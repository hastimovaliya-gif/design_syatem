import { describe, expect, it } from "vitest";

import {
    createProbeName,
    resolveLocalRegistryEndpoint,
    resolvePnpmInvocation
} from "../../scripts/test-scaffold-e2e.mjs";

describe("Matrix UI registry add E2E runner configuration", () => {
    it("creates a unique lowercase kebab-case disposable component name", () => {
        const name = createProbeName({ pid: 12345, timestamp: 1_798_734_567_890 });

        expect(name).toMatch(/^matrix-ui-e2e-[a-z0-9]+-[a-z0-9]+$/);
        expect(name).toBe("matrix-ui-e2e-12345-mybs4b82");
    });

    it("uses the configured local registry port and derives the registry index URL", () => {
        const endpoint = resolveLocalRegistryEndpoint({
            registries: {
                "@matrix-ui": "http://127.0.0.1:4174/r/{name}.json"
            }
        });

        expect(endpoint).toEqual({
            template: "http://127.0.0.1:4174/r/{name}.json",
            host: "127.0.0.1",
            port: 4174,
            registryIndexUrl: "http://127.0.0.1:4174/r/registry.json"
        });
    });

    it("does not assume a hard-coded registry port", () => {
        const endpoint = resolveLocalRegistryEndpoint({
            registries: {
                "@matrix-ui": "http://127.0.0.1:5179/r/{name}.json"
            }
        });

        expect(endpoint.port).toBe(5179);
        expect(endpoint.registryIndexUrl).toBe("http://127.0.0.1:5179/r/registry.json");
    });

    it("rejects a missing registry mapping or item placeholder", () => {
        expect(() => resolveLocalRegistryEndpoint({})).toThrow(/local URL containing the \{name\} placeholder/);
        expect(() => resolveLocalRegistryEndpoint({
            registries: { "@matrix-ui": "http://127.0.0.1:4174/r/registry.json" }
        })).toThrow(/local URL containing the \{name\} placeholder/);
    });

    it("rejects non-loopback registry hosts", () => {
        expect(() => resolveLocalRegistryEndpoint({
            registries: { "@matrix-ui": "https://registry.example.test/r/{name}.json" }
        })).toThrow(/only supports the consumer fixture's local/);
    });

    it("rejects malformed registry item URL paths", () => {
        expect(() => resolveLocalRegistryEndpoint({
            registries: { "@matrix-ui": "http://127.0.0.1:4174/items/{name}.json" }
        })).toThrow(/must use the local fixture path/);
    });

    it("spawns the public add command through pnpm on Windows", () => {
        const invocation = resolvePnpmInvocation(["run", "add", "component", "probe"], {
            npmExecPath: "C:\\Users\\user\\AppData\\Roaming\\npm\\node_modules\\pnpm\\pnpm.exe",
            platform: "win32",
            nodePath: "C:\\Program Files\\nodejs\\node.exe",
            fileExists: () => true
        });

        expect(invocation).toEqual({
            command: "C:\\Users\\user\\AppData\\Roaming\\npm\\node_modules\\pnpm\\pnpm.exe",
            args: ["run", "add", "component", "probe"],
            shell: false
        });
    });

    it("runs a JavaScript pnpm CLI entry point through Node on Windows", () => {
        const invocation = resolvePnpmInvocation(["--version"], {
            npmExecPath: "C:\\tools\\pnpm\\pnpm.cjs",
            platform: "win32",
            nodePath: "C:\\Program Files\\nodejs\\node.exe",
            fileExists: () => true
        });

        expect(invocation).toEqual({
            command: "C:\\Program Files\\nodejs\\node.exe",
            args: ["C:\\tools\\pnpm\\pnpm.cjs", "--version"],
            shell: false
        });
    });

    it("uses the Windows shell for pnpm command shims", () => {
        const invocation = resolvePnpmInvocation(["--version"], {
            npmExecPath: "C:\\tools\\pnpm\\pnpm.cmd",
            platform: "win32",
            fileExists: () => true
        });

        expect(invocation).toEqual({
            command: "C:\\tools\\pnpm\\pnpm.cmd",
            args: ["--version"],
            shell: true
        });
    });

    it("falls back to the platform pnpm command when npm_execpath is unavailable", () => {
        expect(resolvePnpmInvocation(["--version"], {
            npmExecPath: undefined,
            platform: "win32",
            fileExists: () => false
        })).toEqual({ command: "pnpm.cmd", args: ["--version"], shell: true });

        expect(resolvePnpmInvocation(["--version"], {
            npmExecPath: undefined,
            platform: "linux",
            fileExists: () => false
        })).toEqual({ command: "pnpm", args: ["--version"], shell: false });
    });
});
