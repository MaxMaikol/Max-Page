// MAX PAGE · admin-guard
// Admin login through the server: counts failed attempts by IP, blocks after 4,
// and saves a private "letter" (security_events) the admin reads in the panel.
// The password is only passed on to Supabase Auth; it is never stored.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://maxmaikol.github.io"];
const MAX_FAILS = 4;                  // after 4 failures, the 5th attempt is blocked
const WINDOW_MS = 24 * 60 * 60 * 1000; // a block lasts 24 h
const MAX_LOGGED_PER_IP = 60;          // stop writing letters for one IP after this many (anti-flood)
const FAIL_KINDS = ["wrong_password", "not_admin", "blocked"];

function key(jsonName: string, legacyName: string): string {
  try {
    const keys = JSON.parse(Deno.env.get(jsonName) ?? "{}");
    if (keys.default) return keys.default;
  } catch { /* fall back to the legacy key */ }
  return Deno.env.get(legacyName) ?? "";
}
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const PUBLISHABLE_KEY = key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
const SECRET_KEY = key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const adminDb = createClient(SUPABASE_URL, SECRET_KEY, noSession);

const clip = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}

function clientIp(req: Request): string {
  const h = req.headers;
  const ip = h.get("cf-connecting-ip") || h.get("x-real-ip") || (h.get("x-forwarded-for") ?? "").split(",")[0];
  return (ip ?? "").trim() || "desconocida";
}

async function lookupPlace(ip: string) {
  if (!ip || ip === "desconocida") return {};
  try {
    const r = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,region,city,connection`, {
      signal: AbortSignal.timeout(3000),
    });
    const j = await r.json();
    if (!j?.success) return {};
    return {
      country: clip(j.country, 80),
      region: clip(j.region, 80),
      city: clip(j.city, 80),
      isp: clip(j.connection?.isp || j.connection?.org, 120),
    };
  } catch {
    return {};
  }
}

// Group by network block, so an attacker who rotates IPs inside one provider range is still counted:
// IPv4 -> first 3 parts (a.b.c.*), IPv6 -> first 4 groups.
function netPattern(ip: string): string {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return ip.split(".").slice(0, 3).join(".") + ".%";
  if (ip.includes(":")) return ip.toLowerCase().split(":").slice(0, 4).join(":") + ":%";
  return ip;
}

// Failures from this network block since its last good admin login, within the 24 h window.
async function ipStatus(ip: string) {
  const net = netPattern(ip);
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { data: lastOk } = await adminDb.from("security_events").select("created_at")
    .like("ip", net).eq("kind", "admin_ok").gte("created_at", since)
    .order("created_at", { ascending: false }).limit(1);
  const from = lastOk?.[0]?.created_at ?? since;
  const { data: rows } = await adminDb.from("security_events").select("kind")
    .like("ip", net).in("kind", FAIL_KINDS).gt("created_at", from).limit(MAX_LOGGED_PER_IP + 1);
  const list = rows ?? [];
  const fails = list.filter((r) => r.kind === "wrong_password").length;
  const hacked = list.some((r) => r.kind === "not_admin");
  return { fails, logged: list.length, blocked: hacked || fails >= MAX_FAILS };
}

async function writeLetter(kind: string, req: Request, ip: string, body: Record<string, any>, details = {}) {
  const place = await lookupPlace(ip);
  const c = body?.client ?? {};
  const { error } = await adminDb.from("security_events").insert({
    kind,
    ip,
    ...place,
    user_agent: clip(req.headers.get("user-agent"), 400),
    language: clip(c.language, 60) ?? clip(req.headers.get("accept-language"), 60),
    timezone: clip(c.timezone, 60),
    screen: clip(c.screen, 30),
    email_tried: clip(body?.email, 200),
    details,
  });
  if (error) console.error("security_events insert", error);
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  const reply = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  let body: Record<string, any> = {};
  try { body = await req.json(); } catch { /* empty body */ }
  const ip = clientIp(req);

  try {
    const state = await ipStatus(ip);

    if (body.action === "check") return reply({ blocked: state.blocked });
    if (body.action !== "login") return reply({ error: "bad_action" }, 400);

    if (state.blocked) {
      if (state.logged < MAX_LOGGED_PER_IP) await writeLetter("blocked", req, ip, body);
      return reply({ ok: false, blocked: true });
    }

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password || email.length > 200 || password.length > 200) {
      return reply({ ok: false, blocked: false, remaining: MAX_FAILS - state.fails, message: "Introduce tu correo y contraseña." });
    }

    const authDb = createClient(SUPABASE_URL, PUBLISHABLE_KEY, noSession);
    const { data, error } = await authDb.auth.signInWithPassword({ email, password });

    if (error || !data?.session) {
      if (error?.status === 429) {
        return reply({ ok: false, blocked: false, remaining: MAX_FAILS - state.fails, message: "Demasiados intentos seguidos. Espera un momento." });
      }
      await writeLetter("wrong_password", req, ip, body, { auth_error: clip(error?.message, 200) });
      const remaining = Math.max(MAX_FAILS - (state.fails + 1), 0);
      return reply({ ok: false, blocked: false, remaining, message: "Correo o contraseña incorrectos." });
    }

    const { data: adminRow } = await adminDb.from("admin_users").select("user_id")
      .eq("user_id", data.user.id).maybeSingle();
    if (!adminRow) {
      // A real account that is not the admin: end its session and treat it as an intrusion.
      await adminDb.auth.admin.signOut(data.session.access_token).catch(() => {});
      await writeLetter("not_admin", req, ip, body, { user_id: data.user.id });
      return reply({ ok: false, blocked: true });
    }

    await writeLetter("admin_ok", req, ip, body);
    return reply({
      ok: true,
      session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
    });
  } catch (e) {
    console.error(e);
    return reply({ ok: false, error: "server_error", message: "Error del servidor. Inténtalo de nuevo." }, 500);
  }
});
