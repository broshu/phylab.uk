import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

test("closed without an Access token", async () => {
  const r = await worker.fetch(new Request("https://stats.phylab.uk/"), { ACCESS_TEAM_DOMAIN: "x.cloudflareaccess.com", ACCESS_AUD: "a" });
  assert.equal(r.status, 403);
});
test("closed while Access is not set up", async () => {
  const r = await worker.fetch(new Request("https://stats.phylab.uk/api/visits", { headers: { "Cf-Access-Jwt-Assertion": "a.b.c" } }), { ACCESS_TEAM_DOMAIN: "", ACCESS_AUD: "" });
  assert.equal(r.status, 403);
});
