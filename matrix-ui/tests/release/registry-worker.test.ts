import { describe, expect, it } from "vitest";

import worker from "../../../cloudflare/registry/src/index.js";

const TOKEN = "a".repeat(64);
const NEXT_TOKEN = "b".repeat(64);

function createEnv(overrides: Record<string, unknown> = {}) {
    const requestedAssets: string[] = [];
    const files: Record<string, string> = {
        "/button.json": JSON.stringify({ name: "button" }),
        "/registry.json": JSON.stringify({ name: "matrix-ui", items: [] })
    };

    return {
        requestedAssets,
        env: {
            REGISTRY_TOKEN: TOKEN,
            ASSETS: {
                async fetch(request: Request) {
                    const { pathname } = new URL(request.url);
                    requestedAssets.push(pathname);
                    const body = files[pathname];
                    return body === undefined
                        ? new Response("missing", { status: 404 })
                        : new Response(body, { status: 200, headers: { "content-type": "application/json" } });
                }
            },
            ...overrides
        }
    };
}

function call(path: string, init: RequestInit = {}, env = createEnv().env) {
    return worker.fetch(new Request(`https://registry.example.com${path}`, init), env);
}

const authorized = (token = TOKEN) => ({ headers: { authorization: `Bearer ${token}` } });

describe("registry worker", () => {
    it("serves an item to a caller with the right token", async () => {
        const response = await call("/r/button.json", authorized());

        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain("application/json");
        expect(response.headers.get("cache-control")).toBe("no-store");
        expect(await response.json()).toEqual({ name: "button" });
    });

    it("maps /r/<name>.json to the flat asset path", async () => {
        const { env, requestedAssets } = createEnv();

        await call("/r/registry.json", authorized(), env);

        expect(requestedAssets).toEqual(["/registry.json"]);
    });

    it("rejects missing, malformed and wrong tokens with 401", async () => {
        for (const init of [
            {},
            { headers: { authorization: "Basic abc" } },
            { headers: { authorization: "Bearer " } },
            authorized("c".repeat(64)),
            authorized(TOKEN.slice(0, -1))
        ]) {
            const response = await call("/r/button.json", init);

            expect(response.status).toBe(401);
            expect(response.headers.get("www-authenticate")).toContain("Bearer");
        }
    });

    it("does not touch the assets for an unauthorized request", async () => {
        const { env, requestedAssets } = createEnv();

        await call("/r/button.json", {}, env);

        expect(requestedAssets).toEqual([]);
    });

    it("accepts the next token during rotation", async () => {
        const { env } = createEnv({ REGISTRY_TOKEN_NEXT: NEXT_TOKEN });

        expect((await call("/r/button.json", authorized(NEXT_TOKEN), env)).status).toBe(200);
        expect((await call("/r/button.json", authorized(TOKEN), env)).status).toBe(200);
    });

    it("fails closed when no usable token is configured", async () => {
        for (const env of [
            createEnv({ REGISTRY_TOKEN: undefined }).env,
            createEnv({ REGISTRY_TOKEN: "too-short" }).env
        ]) {
            const response = await call("/r/button.json", authorized("too-short"), env);

            expect(response.status).toBe(500);
        }
    });

    it("only serves /r/<name>.json paths", async () => {
        for (const path of ["/", "/button.json", "/r/", "/r/button", "/r/../secret.json", "/r/a/b.json", "/r/Button.json"]) {
            const response = await call(path, authorized());

            expect(response.status).toBe(404);
        }
    });

    it("returns 404 for an item that is not in the release", async () => {
        const response = await call("/r/card.json", authorized());

        expect(response.status).toBe(404);
    });

    it("rejects methods other than GET and HEAD", async () => {
        const response = await call("/r/button.json", { method: "POST", ...authorized() });

        expect(response.status).toBe(405);
        expect(response.headers.get("allow")).toBe("GET, HEAD");
    });

    it("answers HEAD without a body", async () => {
        const response = await call("/r/button.json", { method: "HEAD", ...authorized() });

        expect(response.status).toBe(200);
        expect(await response.text()).toBe("");
    });

    it("exposes a health check that needs no token and returns no data", async () => {
        const response = await call("/healthz");

        expect(response.status).toBe(200);
        expect(await response.text()).toBe("ok\n");
    });
});