const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  proxyConfiguration,
} = require("../../../scripts/configure-vercel-proxy.cjs");
test("static Vercel proxy routes API before SPA and includes no ephemeral backend service", () => {
  const config = proxyConfiguration("https://api.school.example");
  assert.deepEqual(config.rewrites, [
    {
      source: "/api/:path*",
      destination: "https://api.school.example/api/:path*",
    },
    { source: "/(.*)", destination: "/index.html" },
  ]);
  assert.equal(config.services, undefined);
  assert.equal(config.outputDirectory, "packages/frontend/dist");
  for (const url of [
    "http://api.school.example",
    "https://user:pass@api.school.example",
    "https://api.school.example/api",
    "https://api.school.example?token=secret",
    "https://localhost",
  ])
    assert.throws(() => proxyConfiguration(url));
});
