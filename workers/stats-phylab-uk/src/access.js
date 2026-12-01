// Checks the Cloudflare Access token (header Cf-Access-Jwt-Assertion) on every request, so the page stays closed
// even if the Access application is removed or the route is reached some other way.
const enc = new TextEncoder();
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
let keys = { at: 0, list: [] };

async function jwks(team) {
  if (Date.now() - keys.at < 3600_000 && keys.list.length) return keys.list;
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error("certs " + r.status);
  keys = { at: Date.now(), list: (await r.json()).keys || [] };
  return keys.list;
}

/** true when the request carries a valid Access token for this application */
export async function allowed(request, env) {
  const team = String(env.ACCESS_TEAM_DOMAIN || "").trim(), aud = String(env.ACCESS_AUD || "").trim();
  if (!team || !aud) return false;                           // not set up yet: closed
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return false;
  try {
    const head = JSON.parse(new TextDecoder().decode(b64(h)));
    const jwk = (await jwks(team)).find((k) => k.kid === head.kid);
    if (!jwk || head.alg !== "RS256") return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), enc.encode(`${h}.${p}`)))) return false;
    const c = JSON.parse(new TextDecoder().decode(b64(p)));
    const auds = Array.isArray(c.aud) ? c.aud : [c.aud];
    return auds.includes(aud) && c.exp > Date.now() / 1000 && c.iss === `https://${team}`;
  } catch (e) { return false; }
}
