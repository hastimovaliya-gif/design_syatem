// Post-deploy check for the Matrix UI private registry.
//
// Usage (all configuration comes from the environment so the token never appears
// on a command line):
//   REGISTRY_URL=https://matrix-ui-registry.example.workers.dev \
//   REGISTRY_TOKEN=... EXPECTED_TAG=v0.1.0-alpha.1 EXPECTED_ITEM_COUNT=68 \
//   node cloudflare/registry/smoke-test.mjs
//
// It proves four things about the deployed registry:
//   1. the Worker is alive,
//   2. it refuses callers without a token (the registry is not public),
//   3. it serves the release that was just published (tag and item count),
//   4. every served file is byte-for-byte what the release manifest recorded.

import crypto from "node:crypto";

const BASE_URL = (process.env.REGISTRY_URL ?? "").replace(/\/+$/, "");
const TOKEN = process.env.REGISTRY_TOKEN ?? "";
const EXPECTED_TAG = process.env.EXPECTED_TAG || undefined;
const EXPECTED_ITEM_COUNT = process.env.EXPECTED_ITEM_COUNT
  ? Number(process.env.EXPECTED_ITEM_COUNT)
  : undefined;
const ATTEMPTS = Number(process.env.SMOKE_ATTEMPTS ?? 12);
const DELAY_MS = Number(process.env.SMOKE_DELAY_MS ?? 5000);

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function get(pathname, { authenticated = false } = {}) {
  return fetch(`${BASE_URL}${pathname}`, {
    headers: authenticated ? { authorization: `Bearer ${TOKEN}` } : {},
    redirect: "manual",
    signal: AbortSignal.timeout(15_000)
  });
}

function expectStatus(response, expected, label) {
  if (response.status !== expected) {
    throw new Error(`${label}: expected HTTP ${expected} but received ${response.status}.`);
  }
}

async function verifyOnce() {
  expectStatus(await get("/healthz"), 200, "Health check");

  const anonymous = await get("/r/registry.json");
  if (anonymous.status === 200) {
    throw new Error("SECURITY: the registry answered a request with no token. It must be private.");
  }
  expectStatus(anonymous, 401, "Request without a token");

  const manifestResponse = await get("/r/release-manifest.json", { authenticated: true });
  expectStatus(manifestResponse, 200, "Release manifest");
  const manifest = await manifestResponse.json();

  if (EXPECTED_TAG && manifest.tag !== EXPECTED_TAG) {
    throw new Error(`Registry is serving '${manifest.tag}', expected '${EXPECTED_TAG}' (old version still live?).`);
  }
  if (!Array.isArray(manifest.items) || manifest.items.length !== manifest.itemCount) {
    throw new Error("Release manifest is inconsistent: itemCount does not match its items list.");
  }
  if (EXPECTED_ITEM_COUNT !== undefined && manifest.itemCount !== EXPECTED_ITEM_COUNT) {
    throw new Error(`Registry serves ${manifest.itemCount} item(s), expected ${EXPECTED_ITEM_COUNT}.`);
  }

  const indexResponse = await get("/r/registry.json", { authenticated: true });
  expectStatus(indexResponse, 200, "Registry index");
  const index = await indexResponse.json();
  const indexed = index.items.map((item) => item.name).sort().join(",");
  const released = manifest.items.map((item) => item.name).sort().join(",");
  if (indexed !== released) {
    throw new Error("registry.json and release-manifest.json list different items.");
  }

  for (const item of manifest.items) {
    const response = await get(`/r/${item.name}.json`, { authenticated: true });
    expectStatus(response, 200, `Item '${item.name}'`);
    const hash = crypto.createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
    if (hash !== item.sha256) {
      throw new Error(`Item '${item.name}' does not match the release manifest checksum.`);
    }
  }

  return manifest;
}

async function main() {
  if (!BASE_URL) throw new Error("Set REGISTRY_URL to the deployed registry address.");
  if (TOKEN.length < 32) throw new Error("Set REGISTRY_TOKEN to the registry access token.");

  // A fresh deploy and a new secret can take a few seconds to reach every location.
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const manifest = await verifyOnce();
      console.log(`[Matrix UI smoke test] OK: ${manifest.tag ?? "dry run"} is live with ${manifest.itemCount} verified item(s).`);
      return;
    } catch (error) {
      console.log(`[Matrix UI smoke test] Attempt ${attempt}/${ATTEMPTS} failed: ${error.message}`);
      if (attempt === ATTEMPTS) throw error;
      await sleep(DELAY_MS);
    }
  }
}

main().catch((error) => {
  console.error(`\n[Matrix UI smoke test] FAILED: ${error.message}\n`);
  process.exitCode = 1;
});