// MAX PAGE · visit
// 1) Records one row per visitor session (IP, approximate place, device, Username) so the admin can see
//    who is online and who visited in the last 7 days. Rows are reused for the same visitor for 30 minutes
//    and deleted after 7 days.
// 2) Usernames: a visitor claims a unique Username (action "claim"); the browser keeps it with a private
//    token (only its SHA-256 is stored). A Username unused for 30 days is deleted and becomes free again.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://maxmaikol.github.io"];
const REUSE_MS = 30 * 60 * 1000;
const KEEP_DAYS = 7;
const USER_DAYS = 30;
const NEW_USERS_PER_IP_PER_DAY = 5;
const DAY = 86400 * 1000;

function key(jsonName: string, legacyName: string): string {
  try {
    const keys = JSON.parse(Deno.env.get(jsonName) ?? "{}");
    if (keys.default) return keys.default;
  } catch { /* legacy key */ }
  return Deno.env.get(legacyName) ?? "";
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const clip = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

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
    return { country: clip(j.country, 80), region: clip(j.region, 80), city: clip(j.city, 80), isp: clip(j.connection?.isp || j.connection?.org, 120) };
  } catch {
    return {};
  }
}

// ---------- Usernames ----------
const RESERVED = ["admin", "administrador", "administrator", "root", "max", "maxpage", "moderador", "moderator", "mod",
  "system", "sistema", "soporte", "support", "owner", "staff", "oficial", "official", "null", "undefined", "anonimo", "anonymous"];
function checkUsername(raw: unknown): { name?: string; key?: string; error?: string } {
  const name = String(raw ?? "").normalize("NFC").trim();
  if (name.length < 3 || name.length > 20) return { error: "length" };
  if (!/^[\p{L}\p{N}](?:[\p{L}\p{N}._-]*[\p{L}\p{N}])?$/u.test(name)) return { error: "chars" };
  const k = name.normalize("NFKC").toLowerCase();
  const plain = k.replace(/[._-]/g, "");
  if (RESERVED.includes(plain) || /admin|administr|moderat|maxpage/.test(plain)) return { error: "reserved" };
  return { name, key: k };
}
async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
type SiteUser = { id: string; username: string; visits: number };
// The browser's saved Username, checked against its token. "unknown" = deleted, expired or not valid.
async function authUser(u: any): Promise<SiteUser | "unknown" | null> {
  if (!u || typeof u !== "object") return null;
  if (typeof u.id !== "string" || !UUID.test(u.id) || typeof u.token !== "string" || u.token.length < 32 || u.token.length > 200) return "unknown";
  const { data } = await db.from("site_users").select("id,username,token_hash,last_seen,visits").eq("id", u.id).maybeSingle();
  if (!data || data.token_hash !== await sha256(u.token)) return "unknown";
  if (Date.parse(data.last_seen) < Date.now() - USER_DAYS * DAY) {
    await db.from("site_users").delete().eq("id", data.id);
    return "unknown";
  }
  return { id: data.id, username: data.username, visits: data.visits ?? 0 };
}
async function cleanupUsers() {
  await db.from("site_users").delete().lt("last_seen", ago(USER_DAYS * DAY));
}

async function claim(body: any, ip: string, ua: string | null, reply: (o: unknown, s?: number) => Response) {
  const chk = checkUsername(body.username);
  if (chk.error) return reply({ ok: false, error: chk.error });
  await cleanupUsers();
  const now = new Date().toISOString();
  const visitId = typeof body.visit_id === "string" && UUID.test(body.visit_id) ? body.visit_id : null;
  const current = await authUser(body.user);

  let user: SiteUser, token: string | undefined;
  if (current && current !== "unknown") {
    // Change of Username for a visitor who already has one.
    const { error } = await db.from("site_users").update({ username: chk.name, username_key: chk.key, last_seen: now, last_ip: ip, user_agent: ua })
      .eq("id", current.id);
    if (error) return reply({ ok: false, error: error.code === "23505" ? "taken" : "server" });
    await db.from("visits").update({ username: chk.name }).eq("user_id", current.id);
    user = { ...current, username: chk.name! };
  } else {
    const { count } = await db.from("site_users").select("id", { count: "exact", head: true })
      .eq("created_ip", ip).gt("created_at", ago(DAY));
    if ((count ?? 0) >= NEW_USERS_PER_IP_PER_DAY) return reply({ ok: false, error: "too_many" });
    let place: Record<string, unknown> = {};
    if (visitId) {
      const { data: v } = await db.from("visits").select("country,region,city,isp").eq("id", visitId).eq("ip", ip).maybeSingle();
      if (v) place = v;
    }
    if (!Object.keys(place).length) place = await lookupPlace(ip);
    token = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
    const { data, error } = await db.from("site_users").insert({
      username: chk.name, username_key: chk.key, token_hash: await sha256(token),
      created_ip: ip, last_ip: ip, user_agent: ua, ...place,
    }).select("id,username,visits").single();
    if (error) return reply({ ok: false, error: error.code === "23505" ? "taken" : "server" });
    user = data as SiteUser;
  }
  if (visitId) await db.from("visits").update({ user_id: user.id, username: user.username }).eq("id", visitId).eq("ip", ip);
  return reply({ ok: true, user: { id: user.id, username: user.username }, ...(token ? { token } : {}) });
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  const reply = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405);

  let body: Record<string, any> = {};
  try { body = await req.json(); } catch { /* empty */ }
  const ip = clientIp(req);
  const ua = clip(req.headers.get("user-agent"), 400);
  const c = body?.client ?? {};
  const now = new Date().toISOString();

  try {
    if (body.action === "claim") return await claim(body, ip, ua, reply);

    const who = await authUser(body.user);
    const user = who && who !== "unknown" ? who : null;
    const userStatus = user ? "ok" : who === "unknown" ? "unknown" : "none";
    const tag = user ? { user_id: user.id, username: user.username } : {};
    const answer = (visitId: string) => reply({ visit_id: visitId, user_status: userStatus, user: user ? { id: user.id, username: user.username } : null });
    const touchUser = async (fresh: boolean, place: Record<string, unknown> = {}) => {
      if (!user) return;
      await db.from("site_users").update({ last_seen: now, last_ip: ip, user_agent: ua, ...place, ...(fresh ? { visits: (user.visits ?? 0) + 1 } : {}) })
        .eq("id", user.id);
    };

    // Same tab coming back (reload / new page): keep its row if it is still from this IP.
    if (typeof body.visit_id === "string" && UUID.test(body.visit_id)) {
      const { data } = await db.from("visits").update({ last_seen: now, page: clip(c.page, 120), ...tag })
        .eq("id", body.visit_id).eq("ip", ip).gt("last_seen", ago(12 * 3600 * 1000))
        .select("id");
      if (data?.length) { await touchUser(false); return answer(data[0].id); }
    }
    // Same visitor (IP + browser) seen in the last 30 minutes: reuse that row.
    const { data: recent } = await db.from("visits").select("id")
      .eq("ip", ip).eq("user_agent", ua ?? "").gt("last_seen", ago(REUSE_MS))
      .order("last_seen", { ascending: false }).limit(1);
    if (recent?.length) {
      await db.from("visits").update({ last_seen: now, page: clip(c.page, 120), ...tag }).eq("id", recent[0].id);
      await touchUser(false);
      return answer(recent[0].id);
    }

    const place = await lookupPlace(ip);
    const { data: row, error } = await db.from("visits").insert({
      ip, ...place, ...tag,
      user_agent: ua,
      language: clip(c.language, 60) ?? clip(req.headers.get("accept-language"), 60),
      timezone: clip(c.timezone, 60),
      screen: clip(c.screen, 30),
      page: clip(c.page, 120),
    }).select("id").single();
    if (error) throw error;
    await touchUser(true, place);

    // Housekeeping: visits are kept for 7 days, unused Usernames for 30 days.
    await db.from("visits").delete().lt("last_seen", ago(KEEP_DAYS * DAY));
    await cleanupUsers();
    return answer(row.id);
  } catch (e) {
    console.error(e);
    return reply({ error: "server_error" }, 500);
  }
});
