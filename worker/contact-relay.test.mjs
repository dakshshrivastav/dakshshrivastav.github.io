import test from "node:test";
import assert from "node:assert/strict";
import relay from "./contact-relay.js";

const site = "https://dakshshrivastav.github.io";
const valid = { name: "Ada", reason: "Question", message: "Hello" };
const env = { DISCORD_WEBHOOK_URL: "https://example.invalid/test" };
function send(data, origin = site, method = "POST", bindings = env, ctx) {
  return relay.fetch(new Request("https://relay.invalid", {
    method, headers: { origin, "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(data) : undefined,
  }), bindings, ctx);
}

test("origin and method checks", async () => {
  for (const origin of [site, "http://localhost:8080", "http://127.0.0.1:3000"]) {
    const response = await send(null, origin, "OPTIONS");
    assert.equal(response.status, 204);
    assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  }
  assert.equal((await send(valid, site + ".invalid")).status, 403);
  assert.equal((await send(null, site, "GET")).status, 405);
});

test("honeypot and validation never forward", async t => {
  const outbound = t.mock.method(globalThis, "fetch", () => Response.json({}));
  assert.deepEqual(await (await send({ website: "spam" })).json(), { ok: true });
  for (const key of ["name", "reason", "message"]) {
    for (const value of [undefined, "  ", 42, "x".repeat(1501)]) {
      assert.equal((await send({ ...valid, [key]: value })).status, 400);
    }
  }
  assert.equal(outbound.mock.callCount(), 0);
});

test("Discord controls success, optional email runs separately", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", (url, init) => {
    calls.push(JSON.parse(init.body));
    return Response.json({}, { status: calls.length === 1 ? 200 : 502 });
  });
  let email;
  const response = await send(valid, site, "POST", {
    ...env, RESEND_API_KEY: "test", EMAIL_FROM: "a@example.invalid", EMAIL_TO: "b@example.invalid",
  }, { waitUntil(task) { email = task; } });
  await email;
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(calls[0].embeds[0].description, valid.message);
  assert.match(calls[1].text, /Ada/);
  assert.equal((await send(valid)).status, 502);
});
