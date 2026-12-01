// stats.phylab.uk — who opened the sites. Reads the shared "visits" dataset written by the site Workers:
// index1 = host name, blob1 = path, blob2 = country, blob3 = city, blob4 = device (headset / other), blob5 = network name, blob6 = "ok" (counted) or "dc" (cloud-server network, hidden).
// Only rows written by the in-browser counter (blob6 = "ok") are shown: the older rows counted every download, robots included.
import { page } from "./page.js";

const rowsOf = (r) => (Array.isArray(r) ? r : r?.data ?? r?.rows ?? r?.results ?? r?.result?.data ?? r?.result ?? []);

async function visits_(env, days, all) {
  const start = new Date(Date.now() - days * 86400_000).toISOString();
  const res = await env.ANALYTICS_SQL.query({
    query: `SELECT timestamp, index1, blob1, blob2, blob3, blob4, blob5, blob6 FROM events.analyticsEngine."visits" WHERE timestamp >= $start AND blob6 ${all ? "!= ''" : "= 'ok'"} ORDER BY timestamp DESC LIMIT 5000`,
    params: { start },
  });
  return rowsOf(res).map((r) => {
    const o = Array.isArray(r) ? { timestamp: r[0], index1: r[1], blob1: r[2], blob2: r[3], blob3: r[4], blob4: r[5], blob5: r[6], blob6: r[7] } : r;
    return { t: new Date(String(o.timestamp).includes("T") || String(o.timestamp).endsWith("Z") ? o.timestamp : String(o.timestamp).replace(" ", "T") + "Z").toISOString(), site: o.index1, path: o.blob1, country: o.blob2, city: o.blob3, device: o.blob4, network: o.blob5, kind: o.blob6 };
  });
}

const cache = new Map();   // days -> { at, visits }: the page is public, so the dataset is asked at most once a minute
async function cached(env, days, all) {
  const key = days + (all ? "a" : "");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60_000) return hit.visits;
  const visits = await visits_(env, days, all);
  cache.set(key, { at: Date.now(), visits });
  return visits;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = { "cache-control": "public, max-age=30" };
    if (url.pathname === "/api/visits") {
      const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get("days"), 10) || 7));
      try { return Response.json({ visits: await cached(env, days, url.searchParams.get("all") === "1") }, { headers }); }
      catch (e) { return Response.json({ error: String(e && e.message || e).slice(0, 400) }, { status: 502, headers }); }
    }
    if (url.pathname === "/") return new Response(page, { headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
    return new Response("Not found.", { status: 404, headers });
  },
};
