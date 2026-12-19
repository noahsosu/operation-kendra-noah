import { createClient } from "npm:@supabase/supabase-js@2.120.1";

function toHex(bytes: ArrayBuffer) {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const paystackSecret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!supabaseUrl || !serviceRoleKey || !paystackSecret) return json({ error: "Webhook is not configured." }, 503);

  const rawBody = await request.text();
  const suppliedSignature = request.headers.get("x-paystack-signature") ?? "";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(paystackSecret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const expectedSignature = toHex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  if (!safeEqual(suppliedSignature.toLowerCase(), expectedSignature)) {
    return json({ error: "Invalid webhook signature." }, 401);
  }

  let event: any;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid webhook payload." }, 400);
  }
  const reference = String(event.data?.reference ?? "");
  if (event.event === "charge.failed" && reference) {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await admin.from("platform_payment_transactions")
      .update({ status: "failed" })
      .eq("payment_reference", reference)
      .eq("status", "pending");
    return json({ received: true, failed: true });
  }
  if (event.event !== "charge.success") return json({ received: true });
  if (!reference) return json({ error: "Missing payment reference." }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: transaction, error: transactionError } = await admin
    .from("platform_payment_transactions")
    .select("payment_reference, amount_kobo, currency, status")
    .eq("payment_reference", reference)
    .maybeSingle();

  if (transactionError || !transaction) return json({ error: "Payment reference is not recognised." }, 404);
  if (transaction.status === "paid") return json({ received: true, alreadyFulfilled: true });
  if (transaction.status !== "pending") return json({ error: "Payment is not pending." }, 409);

  const verificationResponse = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${paystackSecret}` } },
  );
  const verification = await verificationResponse.json().catch(() => ({}));
  const verified = verificationResponse.ok && verification.status && verification.data?.status === "success";
  if (!verified
    || verification.data.reference !== transaction.payment_reference
    || Number(verification.data.amount) !== Number(transaction.amount_kobo)
    || verification.data.currency !== transaction.currency) {
    return json({ error: "Payment verification did not match the pending transaction." }, 400);
  }

  const { data: fulfilment, error: fulfilmentError } = await admin.rpc(
    "fulfill_platform_slot_purchase",
    { p_reference: reference },
  );
  if (fulfilmentError) return json({ error: "Verified payment could not be fulfilled." }, 500);

  return json({ received: true, fulfilment });
});
