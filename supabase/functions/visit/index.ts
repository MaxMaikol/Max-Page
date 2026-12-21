// MAX PAGE · visit
// Records one row per visitor session (IP, approximate place, device) so the admin can see who is online.
// Rows are reused for the same visitor for 30 minutes and deleted after 7 days.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = ["https://maxmaikol.github.io"];
const REUSE_MS = 30 * 60 * 1000;
const KEEP_DAYS = 7;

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
    // Same tab coming back (reload / new page): keep its row if it is still from this IP.
    if (typeof body.visit_id === "string" && UUID.test(body.visit_id)) {
      const { data } = await db.from("visits").update({ last_seen: now, page: clip(c.page, 120) })
        .eq("id", body.visit_id).eq("ip", ip).gt("last_seen", new Date(Date.now() - 12 * 3600 * 1000).toISOString())
        .select("id");
      if (data?.length) return reply({ visit_id: data[0].id });
    }
    // Same visitor (IP + browser) seen in the last 30 minutes: reuse that row.
    const { data: recent } = await db.from("visits").select("id")
      .eq("ip", ip).eq("user_agent", ua ?? "").gt("last_seen", new Date(Date.now() - REUSE_MS).toISOString())
      .order("last_seen", { ascending: false }).limit(1);
    if (recent?.length) {
      await db.from("visits").update({ last_seen: now, page: clip(c.page, 120) }).eq("id", recent[0].id);
      return reply({ visit_id: recent[0].id });
    }

    const place = await lookupPlace(ip);
    const { data: row, error } = await db.from("visits").insert({
      ip, ...place,
      user_agent: ua,
      language: clip(c.language, 60) ?? clip(req.headers.get("accept-language"), 60),
      timezone: clip(c.timezone, 60),
      screen: clip(c.screen, 30),
      page: clip(c.page, 120),
    }).select("id").single();
    if (error) throw error;

    // Housekeeping: visits are kept for 7 days only.
    await db.from("visits").delete().lt("last_seen", new Date(Date.now() - KEEP_DAYS * 86400 * 1000).toISOString());
    return reply({ visit_id: row.id });
  } catch (e) {
    console.error(e);
    return reply({ error: "server_error" }, 500);
  }
});
