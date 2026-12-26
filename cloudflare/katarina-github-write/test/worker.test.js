import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  APP_ORIGIN: "https://lina1209.github.io",
  ACCESS_TEAM_DOMAIN: "example-team",
  ACCESS_AUD: "test-audience",
  OWNER_EMAIL: "owner@example.com"
};

function base64url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

test("rejects an unexpected browser origin", async () => {
  const response = await worker.fetch(new Request("https://worker.example/github/tree", {
    method: "POST",
    headers: { origin: "https://attacker.example", "content-type": "application/json" },
    body: JSON.stringify({ repository: "Lina1209/Katarina-", ref: "main" })
  }), env);
  assert.equal(response.status, 403);
});

test("answers CORS preflight only for the configured origin", async () => {
  const response = await worker.fetch(new Request("https://worker.example/github/tree", {
    method: "OPTIONS", headers: { origin: env.APP_ORIGIN }
  }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), env.APP_ORIGIN);
});

test("does not expose routes through GET", async () => {
  const response = await worker.fetch(new Request("https://worker.example/github/tree", {
    method: "GET", headers: { origin: env.APP_ORIGIN }
  }), env);
  assert.equal(response.status, 404);
});

test("rejects unknown POST routes", async () => {
  const response = await worker.fetch(new Request("https://worker.example/unknown", {
    method: "POST", headers: { origin: env.APP_ORIGIN, "content-type": "application/json" },
    body: "{}"
  }), env);
  assert.equal(response.status, 404);
});

test("requires an Access assertion before reading repository data", async () => {
  const response = await worker.fetch(new Request("https://worker.example/github/tree", {
    method: "POST", headers: { origin: env.APP_ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ repository: "Lina1209/Katarina-", ref: "main" })
  }), env);
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Cloudflare Access/);
});

test("rejects a guest identity before the project write route can reach GitHub", async () => {
  const header = base64url({ alg: "RS256", typ: "JWT", kid: "test-key" });
  const payload = base64url({
    iss: "https://example-team.cloudflareaccess.com",
    aud: ["test-audience"],
    exp: Math.floor(Date.now() / 1000) + 300,
    email: "guest@example.com"
  });
  const assertion = header + "." + payload + ".not-a-valid-signature";
  const response = await worker.fetch(new Request("https://worker.example/github/commit", {
    method: "POST",
    headers: {
      origin: env.APP_ORIGIN,
      "content-type": "application/json",
      "cf-access-jwt-assertion": assertion
    },
    body: JSON.stringify({ repository: "Lina1209/Katarina-" })
  }), env);
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /not authorized/i);
});

test("project writes fail closed when the Access assertion is malformed", async () => {
  const response = await worker.fetch(new Request("https://worker.example/github/commit", {
    method: "POST",
    headers: {
      origin: env.APP_ORIGIN,
      "content-type": "application/json",
      "cf-access-jwt-assertion": "not-a-jwt"
    },
    body: JSON.stringify({ repository: "Lina1209/Katarina-" })
  }), env);
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /Invalid Access token/);
});

test("does not expose delete, merge, or deployment mutation routes", async () => {
  for (const route of ["/github/delete", "/github/merge", "/github/deploy", "/github/publish"]) {
    const response = await worker.fetch(new Request("https://worker.example" + route, {
      method: "POST",
      headers: { origin: env.APP_ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ repository: "Lina1209/Katarina-" })
    }), env);
    assert.equal(response.status, 404, route + " must remain unavailable");
  }
});
