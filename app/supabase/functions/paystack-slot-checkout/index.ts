import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  const siteUrl = Deno.env.get("SITE_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !paystackSecret || !siteUrl) {
    return json({ error: "Payment service is not configured." }, 503);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "Sign in before purchasing slots." }, 401);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const user = userData.user;
  if (userError || !user || !user.email_confirmed_at) {
    return json({ error: "A verified creator account is required." }, 401);
  }

  let slots = 1;
  try {
    const body = await request.json();
    slots = Number(body.slots ?? 1);
  } catch {
    return json({ error: "Invalid purchase request." }, 400);
  }
  if (!Number.isInteger(slots) || slots < 1 || slots > 10) {
    return json({ error: "Choose between 1 and 10 additional slots." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: controls } = await admin
    .from("platform_user_controls")
    .select("suspended")
    .eq("user_id", user.id)
    .maybeSingle();
  if (controls?.suspended) return json({ error: "This creator account is suspended." }, 403);

  const { count: launchedCount, error: launchedError } = await admin
    .from("experiences")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id)
    .not("published_at", "is", null);
  const { data: existingCredits, error: creditsError } = await admin
    .from("platform_slot_credit_grants")
    .select("credits_granted")
    .eq("user_id", user.id);
  if (launchedError || creditsError) return json({ error: "Your launch allowance could not be checked." }, 500);
  const extraSlots = (existingCredits ?? []).reduce((total, grant) => total + Number(grant.credits_granted || 0), 0);
  if (Number(launchedCount || 0) < 3 + extraSlots) {
    return json({ error: "Use your available free launch slots before purchasing additional slots." }, 409);
  }

  const { data: settings, error: settingsError } = await admin
    .from("platform_billing_settings")
    .select("payments_enabled, slot_price_kobo")
    .eq("id", 1)
    .single();

  if (settingsError || !settings?.payments_enabled || Number(settings.slot_price_kobo) <= 0) {
    return json({ error: "Additional slot purchases are not currently available." }, 403);
  }

  const { data: account, error: accountError } = await admin.auth.admin.getUserById(user.id);
  if (accountError || !account.user?.email) return json({ error: "The account email could not be verified." }, 400);

  const reference = `CT_SLOT_${crypto.randomUUID().replaceAll("-", "")}`;
  const amount = Number(settings.slot_price_kobo) * slots;
  if (!Number.isSafeInteger(amount) || amount <= 0) return json({ error: "The configured slot price is invalid." }, 500);

  const { error: insertError } = await admin.from("platform_payment_transactions").insert({
    user_id: user.id,
    payment_reference: reference,
    slots_requested: slots,
    amount_kobo: amount,
    currency: "NGN",
    status: "pending",
  });
  if (insertError) return json({ error: "The purchase could not be started." }, 500);

  const paymentResponse = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${paystackSecret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: account.user.email,
      amount: String(amount),
      currency: "NGN",
      reference,
      callback_url: `${siteUrl.replace(/\/$/, "")}/dashboard?payment=complete`,
      metadata: { user_id: user.id, slots, platform: "connection-theory" },
    }),
  });

  const payment = await paymentResponse.json().catch(() => ({}));
  if (!paymentResponse.ok || !payment.status || !payment.data?.authorization_url) {
    await admin.from("platform_payment_transactions").update({ status: "failed" }).eq("payment_reference", reference);
    return json({ error: "Paystack could not initialize this payment." }, 502);
  }

  await admin.from("platform_payment_transactions").update({
    authorization_url: payment.data.authorization_url,
    access_code: payment.data.access_code ?? null,
  }).eq("payment_reference", reference);

  return json({ authorizationUrl: payment.data.authorization_url, reference });
});
