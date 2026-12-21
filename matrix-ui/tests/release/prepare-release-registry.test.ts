import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
    assertDependencyClosure,
    loadLifecycleIndex,
    parseReleaseTag,
    prepareReleaseAssets,
    selectItemNames
} from "../../scripts/prepare-release-registry.mjs";

type Lifecycle = "draft" | "experimental" | "stable";

interface FixtureItem {
    name: string;
    lifecycle: Lifecycle;
    dependsOn?: string[];
}

const temporaryDirectories: string[] = [];

function writeJson(filePath: string, value: unknown) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function createFixture(items: FixtureItem[]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-ui-release-"));
    temporaryDirectories.push(root);

    const registryDirectory = path.join(root, "registry");
    const distDirectory = path.join(root, "dist/r");
    const outputDirectory = path.join(root, "release-assets");

    writeJson(path.join(registryDirectory, "ui/registry.json"), {
        items: items.map((item) => ({
            name: item.name,
            type: "registry:ui",
            meta: { matrix: { lifecycle: item.lifecycle } }
        }))
    });

    for (const item of items) {
        writeJson(path.join(distDirectory, `${item.name}.json`), {
            name: item.name,
            type: "registry:ui",
            registryDependencies: (item.dependsOn ?? []).map((name) => `@matrix-ui/${name}`)
        });
    }
    writeJson(path.join(distDirectory, "registry.json"), {
        name: "matrix-ui",
        homepage: "https://example.com",
        items: items.map((item) => ({ name: item.name, type: "registry:ui" }))
    });

    return { registryDirectory, distDirectory, outputDirectory };
}

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

describe("release tag channels", () => {
    it("maps a plain version to the stable channel", () => {
        expect(parseReleaseTag("v1.2.3")).toEqual({
            tag: "v1.2.3",
            version: "1.2.3",
            prerelease: false,
            minLifecycle: "stable"
        });
    });

    it("maps beta and alpha tags to prerelease channels", () => {
        expect(parseReleaseTag("v1.2.3-beta.2")).toMatchObject({ prerelease: true, minLifecycle: "experimental" });
        expect(parseReleaseTag("v0.1.0-alpha.1")).toMatchObject({ prerelease: true, minLifecycle: "draft" });
    });

    it("rejects tags that are not recognised release versions", () => {
        for (const tag of ["v1", "1.2.3", "v1.2.3-rc.1", "v1.2.3-beta", "latest", ""]) {
            expect(() => parseReleaseTag(tag)).toThrow(/not valid/);
        }
    });
});

describe("lifecycle selection", () => {
    const { registryDirectory } = createFixture([
        { name: "utils", lifecycle: "stable" },
        { name: "theme", lifecycle: "experimental" },
        { name: "button", lifecycle: "draft" }
    ]);
    const index = loadLifecycleIndex(registryDirectory);

    it("includes everything at or above the minimum lifecycle", () => {
        expect(selectItemNames(index, "stable")).toEqual(["utils"]);
        expect(selectItemNames(index, "experimental")).toEqual(["theme", "utils"]);
        expect(selectItemNames(index, "draft")).toEqual(["button", "theme", "utils"]);
    });

    it("rejects an unknown lifecycle", () => {
        expect(() => selectItemNames(index, "toString")).toThrow(/Unknown lifecycle/);
    });
});

describe("dependency closure", () => {
    it("fails when a published item depends on an unpublished one", () => {
        const builtItems = new Map([["card", { registryDependencies: ["@matrix-ui/theme", "@other/thing"] }]]);
        const lifecycleIndex = new Map([["theme", { lifecycle: "draft", category: "base" }]]);

        expect(() => assertDependencyClosure(["card"], builtItems, lifecycleIndex))
            .toThrow(/card depends on @matrix-ui\/theme \(draft\)/);
    });

    it("passes when every matrix-ui dependency is published", () => {
        const builtItems = new Map([
            ["card", { registryDependencies: ["@matrix-ui/theme"] }],
            ["theme", {}]
        ]);

        expect(() => assertDependencyClosure(["card", "theme"], builtItems)).not.toThrow();
    });
});

describe("prepareReleaseAssets", () => {
    const items: FixtureItem[] = [
        { name: "utils", lifecycle: "stable" },
        { name: "theme", lifecycle: "experimental" },
        { name: "button", lifecycle: "draft", dependsOn: ["theme", "utils"] }
    ];

    it("writes only the selected items, a filtered index and a manifest", () => {
        const fixture = createFixture(items);

        const summary = prepareReleaseAssets({ tag: "v0.1.0-beta.1", ...fixture });

        expect(summary.publishedNames).toEqual(["theme", "utils"]);
        expect(summary.skippedNames).toEqual(["button"]);
        expect(fs.readdirSync(fixture.outputDirectory).sort()).toEqual([
            "registry.json",
            "release-manifest.json",
            "theme.json",
            "utils.json"
        ]);

        const index = JSON.parse(fs.readFileSync(path.join(fixture.outputDirectory, "registry.json"), "utf8"));
        expect(index.items.map((item: { name: string }) => item.name).sort()).toEqual(["theme", "utils"]);
        expect(index.homepage).toBe("https://example.com");

        const manifest = JSON.parse(fs.readFileSync(path.join(fixture.outputDirectory, "release-manifest.json"), "utf8"));
        expect(manifest).toMatchObject({ tag: "v0.1.0-beta.1", prerelease: true, minLifecycle: "experimental", itemCount: 2 });
        expect(manifest.items[0].sha256).toMatch(/^[a-f0-9]{64}$/);
    });

    it("publishes everything on an alpha release", () => {
        const fixture = createFixture(items);

        const summary = prepareReleaseAssets({ tag: "v0.1.0-alpha.1", ...fixture });

        expect(summary.publishedNames).toEqual(["button", "theme", "utils"]);
    });

    it("refuses a release whose items depend on items outside the channel", () => {
        const fixture = createFixture([
            { name: "utils", lifecycle: "stable" },
            { name: "card", lifecycle: "stable", dependsOn: ["theme"] },
            { name: "theme", lifecycle: "draft" }
        ]);

        expect(() => prepareReleaseAssets({ tag: "v1.0.0", ...fixture })).toThrow(/not be self-contained/);
    });

    it("fails clearly when the registry has not been built", () => {
        const fixture = createFixture(items);
        fs.rmSync(path.join(fixture.distDirectory, "utils.json"));

        expect(() => prepareReleaseAssets({ tag: "v1.0.0", ...fixture })).toThrow(/utils\.json' is missing/);
    });

    it("does not clear a directory that contains the registry sources", () => {
        const fixture = createFixture(items);

        expect(() => prepareReleaseAssets({
            tag: "v1.0.0",
            ...fixture,
            outputDirectory: path.dirname(fixture.registryDirectory)
        })).toThrow(/Refusing to clear/);
    });

    it("supports a dry run with a minimum lifecycle and no tag", () => {
        const fixture = createFixture(items);

        const summary = prepareReleaseAssets({ minLifecycle: "stable", ...fixture });

        expect(summary.publishedNames).toEqual(["utils"]);
        expect(summary.release.tag).toBeNull();
    });
});