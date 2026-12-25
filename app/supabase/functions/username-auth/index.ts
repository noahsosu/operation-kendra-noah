const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  })

const internalDomain = "accounts.connectiontheory.invalid"

function normalizeUsername(value: unknown) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\\s+/gu, " ").toLocaleLowerCase("en-US")
}

async function usernameEmail(username: string) {
  const bytes = new TextEncoder().encode(username)
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
  return "u_" + hash + "@" + internalDomain
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405)

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return json({ error: "Username sign-in is not configured on the server." }, 500)
  }

  try {
    const contentLength = Number(request.headers.get("content-length") || 0)
    if (contentLength > 12_000) return json({ error: "The request is too large." }, 413)
    const body = await request.json()
    const action = body?.action
    const rawUsername = String(body?.username ?? "").normalize("NFKC").trim().replace(/\\s+/gu, " ")
    const username = normalizeUsername(rawUsername)
    const password = String(body?.password || "")
    const name = String(body?.name || "").trim()
    if (password.includes("\u0000")) return json({ error: "The password contains an unsupported character." }, 400)

    if (!username || rawUsername.length > 64 || /[\\u0000-\\u001F\\u007F-\\u009F]/u.test(rawUsername)) {
      return json({ error: "Choose a username between 1 and 64 characters. Letters, numbers, spaces and symbols are allowed." }, 400)
    }
    if (password.length < 8 || password.length > 72) {
      return json({ error: "Your password must be between 8 and 72 characters." }, 400)
    }

    const internalEmail = await usernameEmail(username)
    const baseUrl = supabaseUrl.replace(/\/$/, "")

    if (action === "register") {
      if (name.length < 2 || name.length > 80) {
        return json({ error: "Your name must be between 2 and 80 characters." }, 400)
      }

      const createResponse = await fetch(baseUrl + "/auth/v1/admin/users", {
        method: "POST",
        headers: {
          apikey: serviceRoleKey,
          Authorization: "Bearer " + serviceRoleKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: internalEmail,
          password,
          email_confirm: true,
          user_metadata: { full_name: name, username: rawUsername, username_normalized: username },
          app_metadata: { account_type: "creator" },
        }),
      })
      const created = await createResponse.json().catch(() => ({}))
      if (!createResponse.ok) {
        if (createResponse.status === 422 || createResponse.status === 409) {
          return json({ error: "That username is unavailable. Choose another one." }, 409)
        }
        return json({ error: "The account could not be created. Please try again." }, 400)
      }
      if (!created?.id) return json({ error: "The account could not be created. Please try again." }, 500)
    } else if (action !== "login") {
      return json({ error: "Choose a valid account action." }, 400)
    }

    const signInResponse = await fetch(baseUrl + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: internalEmail, password }),
    })
    const session = await signInResponse.json().catch(() => ({}))
    if (!signInResponse.ok || !session?.access_token || !session?.user) {
      return json({
        error: action === "register"
          ? "Your account was created, but sign-in could not be completed. Return to Log in and try again."
          : "The username or password is incorrect.",
      }, 401)
    }
    return json(session)
  } catch {
    return json({ error: "The request could not be completed. Please try again." }, 400)
  }
})
