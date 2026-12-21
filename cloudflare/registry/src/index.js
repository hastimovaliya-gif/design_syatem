// Matrix UI private registry gateway (Cloudflare Worker + Static Assets).
//
// Serves the release files in ./release-assets only to callers that present a valid
// bearer token, which is what the shadcn CLI sends when `headers` is set for the
// @matrix-ui registry in a consumer's components.json.
//
// Secrets (set with `wrangler secret put`, or in .dev.vars for local development):
//   REGISTRY_TOKEN       the current token (at least 32 characters)
//   REGISTRY_TOKEN_NEXT  optional second token, accepted during token rotation

const MIN_TOKEN_LENGTH = 32;
const ITEM_PATH = /^\/r\/([a-z0-9][a-z0-9._-]*\.json)$/;
const encoder = new TextEncoder();

const RESPONSE_HEADERS = Object.freeze({
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff"
});

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(`${JSON.stringify(body)}\n`, {
    status,
    headers: { ...RESPONSE_HEADERS, ...extraHeaders }
  });
}

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

// Compares SHA-256 digests (always the same length) without stopping at the first
// difference, and checks every configured token, so timing reveals nothing useful.
async function matchesAnyToken(presentedToken, validTokens) {
  const presentedDigest = await sha256(presentedToken);
  let matched = false;

  for (const validToken of validTokens) {
    const validDigest = await sha256(validToken);
    let difference = 0;
    for (let index = 0; index < presentedDigest.length; index += 1) {
      difference |= presentedDigest[index] ^ validDigest[index];
    }
    if (difference === 0) matched = true;
  }

  return matched;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Unauthenticated liveness check. It exposes no registry data.
    if (url.pathname === "/healthz") {
      return new Response("ok\n", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }
      });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse(405, { error: "method_not_allowed" }, { allow: "GET, HEAD" });
    }

    // Fail closed: never serve the registry when no usable token is configured.
    const validTokens = [env.REGISTRY_TOKEN, env.REGISTRY_TOKEN_NEXT].filter(
      (token) => typeof token === "string" && token.length >= MIN_TOKEN_LENGTH
    );
    if (validTokens.length === 0) {
      return jsonResponse(500, { error: "registry_not_configured" });
    }

    const authorization = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "");
    if (!authorization || !(await matchesAnyToken(authorization[1].trim(), validTokens))) {
      return jsonResponse(401, { error: "unauthorized" }, {
        "www-authenticate": 'Bearer realm="matrix-ui-registry"'
      });
    }

    // Only /r/<name>.json is served; every other asset stays unreachable.
    const route = ITEM_PATH.exec(url.pathname);
    if (!route) return jsonResponse(404, { error: "not_found" });

    const assetResponse = await env.ASSETS.fetch(new Request(new URL(`/${route[1]}`, url), {
      method: request.method
    }));
    if (assetResponse.status === 404) return jsonResponse(404, { error: "not_found" });
    if (!assetResponse.ok) return jsonResponse(502, { error: "asset_unavailable" });

    return new Response(request.method === "HEAD" ? null : assetResponse.body, {
      status: 200,
      headers: RESPONSE_HEADERS
    });
  }
};