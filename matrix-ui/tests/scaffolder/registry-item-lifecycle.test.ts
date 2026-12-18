import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
    addRegistryComponent,
    parseAddArguments
} from "../../scripts/add-item.mjs";
import {
    createRemovalPlan,
    parseRemoveArguments,
    removeRegistryComponent
} from "../../scripts/remove-item.mjs";
import { toPascalCase, validateComponentName } from "../../scripts/registry-item-config.mjs";

const temporaryDirectories: string[] = [];

function writeJson(filePath: string, value: unknown) {
    fs.writeFileSync(filePath, `${JSON.stringify(value, null, 4)}\n`);
}

function createRepositoryFixture() {
    const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-ui-lifecycle-"));
    temporaryDirectories.push(repoRoot);

    const directories = [
        "matrix-ui/registry/ui",
        "matrix-ui/registry/components",
        "matrix-ui/registry/lib",
        "storybook/stories/components",
        "tests/consumer-fixture/tests/components",
        "tests/consumer-fixture/src/components"
    ];
    for (const directory of directories) {
        fs.mkdirSync(path.join(repoRoot, directory), { recursive: true });
    }

    writeJson(path.join(repoRoot, "matrix-ui/registry.json"), {
        $schema: "https://ui.shadcn.com/schema/registry.json",
        name: "@matrix-ui",
        homepage: "https://example.invalid",
        include: [
            "registry/ui/registry.json",
            "registry/components/registry.json",
            "registry/lib/registry.json"
        ]
    });
    writeJson(path.join(repoRoot, "matrix-ui/registry/ui/registry.json"), {
        $schema: "https://ui.shadcn.com/schema/registry.json",
        items: []
    });
    writeJson(path.join(repoRoot, "matrix-ui/registry/components/registry.json"), {
        $schema: "https://ui.shadcn.com/schema/registry.json",
        items: []
    });
    writeJson(path.join(repoRoot, "matrix-ui/registry/lib/registry.json"), {
        $schema: "https://ui.shadcn.com/schema/registry.json",
        items: [
            {
                name: "utils",
                type: "registry:lib",
                files: [{ path: "utils.ts", type: "registry:lib", target: "@lib/utils.ts" }]
            }
        ]
    });

    return repoRoot;
}

function readManifest(repoRoot: string, category: "ui" | "components") {
    return JSON.parse(
        fs.readFileSync(path.join(repoRoot, `matrix-ui/registry/${category}/registry.json`), "utf8")
    );
}

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

describe("matrix-ui registry component lifecycle", () => {
    it("validates lowercase kebab-case names and converts them to PascalCase", () => {
        expect(validateComponentName("camera-preview-tile")).toBe("camera-preview-tile");
        expect(toPascalCase("camera-preview-tile")).toBe("CameraPreviewTile");
        expect(() => validateComponentName("CameraPreviewTile")).toThrow(/lowercase kebab-case/);
        expect(() => validateComponentName("../camera")).toThrow(/lowercase kebab-case/);
        expect(() => validateComponentName("con")).toThrow(/reserved by Windows/);
    });

    it("accepts only the component category for add", () => {
        expect(parseAddArguments(["component", "camera-preview-tile"])).toEqual({
            category: "component",
            name: "camera-preview-tile"
        });
        expect(() => parseAddArguments(["ui", "button"])).toThrow(/Only the 'component' category/);
        expect(() => parseAddArguments([])).toThrow(/Usage:/);
    });

    it("creates the canonical source, Storybook story, consumer test and sorted manifest entry", () => {
        const repoRoot = createRepositoryFixture();
        const result = addRegistryComponent({ repoRoot, name: "camera-preview-tile" });

        expect(result.category).toBe("component");
        expect(result.files).toHaveLength(4);

        const sourcePath = path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx");
        const storyPath = path.join(
            repoRoot,
            "storybook/stories/components/camera-preview-tile/camera-preview-tile.stories.tsx"
        );
        const testPath = path.join(
            repoRoot,
            "tests/consumer-fixture/tests/components/camera-preview-tile.test.tsx"
        );

        expect(fs.readFileSync(sourcePath, "utf8")).toContain("export function CameraPreviewTile");
        expect(fs.readFileSync(storyPath, "utf8")).toContain('"@/components/camera-preview-tile"');
        expect(fs.readFileSync(testPath, "utf8")).toContain(
            'import { CameraPreviewTile } from "@/components/camera-preview-tile"'
        );

        const manifest = readManifest(repoRoot, "components");
        expect(manifest.items).toHaveLength(1);
        expect(manifest.items[0]).toMatchObject({
            name: "camera-preview-tile",
            type: "registry:component",
            registryDependencies: ["@matrix-ui/utils"],
            files: [
                {
                    path: "camera-preview-tile.tsx",
                    type: "registry:component",
                    target: "@components/camera-preview-tile.tsx"
                }
            ],
            meta: {
                matrix: {
                    owner: "matrix-ui",
                    ownership: "matrix-source",
                    lifecycle: "draft"
                }
            }
        });
        expect(readManifest(repoRoot, "ui").items).toHaveLength(0);
    });

    it("rejects a name already registered in any included category", () => {
        const repoRoot = createRepositoryFixture();
        const uiManifestPath = path.join(repoRoot, "matrix-ui/registry/ui/registry.json");
        const uiManifest = readManifest(repoRoot, "ui");
        uiManifest.items.push({ name: "camera-preview-tile", type: "registry:ui" });
        writeJson(uiManifestPath, uiManifest);

        expect(() => addRegistryComponent({ repoRoot, name: "camera-preview-tile" })).toThrow(/globally unique/);
        expect(
            fs.existsSync(path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx"))
        ).toBe(false);
    });

    it("rejects a pre-existing source file without changing the manifest", () => {
        const repoRoot = createRepositoryFixture();
        const sourcePath = path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx");
        fs.writeFileSync(sourcePath, "keep existing source");
        const originalManifest = fs.readFileSync(
            path.join(repoRoot, "matrix-ui/registry/components/registry.json"),
            "utf8"
        );

        expect(() => addRegistryComponent({ repoRoot, name: "camera-preview-tile" })).toThrow(/already exists/);
        expect(fs.readFileSync(sourcePath, "utf8")).toBe("keep existing source");
        expect(
            fs.readFileSync(path.join(repoRoot, "matrix-ui/registry/components/registry.json"), "utf8")
        ).toBe(originalManifest);
    });

    it("requires the components category to be included by the root registry", () => {
        const repoRoot = createRepositoryFixture();
        const rootPath = path.join(repoRoot, "matrix-ui/registry.json");
        const root = JSON.parse(fs.readFileSync(rootPath, "utf8"));
        root.include = ["registry/ui/registry.json", "registry/lib/registry.json"];
        writeJson(rootPath, root);

        expect(() => addRegistryComponent({ repoRoot, name: "camera-preview-tile" })).toThrow(/must explicitly include/);
    });

    it("parses remove dry-run and yes flags and rejects UI removal", () => {
        expect(parseRemoveArguments(["component", "camera-preview-tile", "--dry-run"])).toEqual({
            category: "component",
            name: "camera-preview-tile",
            dryRun: true,
            yes: false
        });
        expect(parseRemoveArguments(["component", "camera-preview-tile", "--yes"]).yes).toBe(true);
        expect(() => parseRemoveArguments(["ui", "button"])).toThrow(/Only the 'component' category/);
        expect(() => parseRemoveArguments(["component", "button", "--force"])).toThrow(/Unknown option/);
        expect(() => parseRemoveArguments(["component"])).toThrow(/Usage:/);
    });

    it("dry-runs removal without changing source files or manifest", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });

        const manifestPath = path.join(repoRoot, "matrix-ui/registry/components/registry.json");
        const originalManifest = fs.readFileSync(manifestPath, "utf8");
        const plan = removeRegistryComponent({
            repoRoot,
            name: "camera-preview-tile",
            dryRun: true
        });

        expect(plan.removed).toBe(false);
        expect(plan.files.some((file) => file.path.endsWith("camera-preview-tile.tsx"))).toBe(true);
        expect(fs.existsSync(path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx"))).toBe(true);
        expect(fs.readFileSync(manifestPath, "utf8")).toBe(originalManifest);
    });

    it("removes only the custom component's files and manifest entry when confirmed", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });

        const uiManifestPath = path.join(repoRoot, "matrix-ui/registry/ui/registry.json");
        const originalUiManifest = fs.readFileSync(uiManifestPath, "utf8");
        const installedCopyPath = path.join(
            repoRoot,
            "tests/consumer-fixture/src/components/camera-preview-tile.tsx"
        );
        const consumerAppPath = path.join(repoRoot, "tests/consumer-fixture/src/App.tsx");
        fs.writeFileSync(installedCopyPath, "consumer-owned installed copy");
        fs.writeFileSync(consumerAppPath, "consumer-owned app");

        const result = removeRegistryComponent({
            repoRoot,
            name: "camera-preview-tile",
            confirmed: true
        });

        expect(result.removed).toBe(true);
        expect(fs.readFileSync(installedCopyPath, "utf8")).toBe("consumer-owned installed copy");
        expect(fs.readFileSync(consumerAppPath, "utf8")).toBe("consumer-owned app");
        expect(fs.existsSync(path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx"))).toBe(false);
        expect(fs.existsSync(path.join(
            repoRoot,
            "storybook/stories/components/camera-preview-tile"
        ))).toBe(false);
        expect(fs.existsSync(path.join(
            repoRoot,
            "tests/consumer-fixture/tests/components/camera-preview-tile.test.tsx"
        ))).toBe(false);
        expect(readManifest(repoRoot, "components").items).toHaveLength(0);
        expect(fs.readFileSync(uiManifestPath, "utf8")).toBe(originalUiManifest);
    });

    it("refuses deletion unless the caller confirms", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });

        expect(() => removeRegistryComponent({ repoRoot, name: "camera-preview-tile" })).toThrow(/requires explicit confirmation/);
        expect(fs.existsSync(path.join(repoRoot, "matrix-ui/registry/components/camera-preview-tile.tsx"))).toBe(true);
    });

    it("rejects an item that exists only in the UI registry", () => {
        const repoRoot = createRepositoryFixture();
        const uiManifestPath = path.join(repoRoot, "matrix-ui/registry/ui/registry.json");
        const uiManifest = readManifest(repoRoot, "ui");
        uiManifest.items.push({ name: "button-example", type: "registry:ui" });
        writeJson(uiManifestPath, uiManifest);

        expect(() => createRemovalPlan({ repoRoot, name: "button-example" })).toThrow(/exists outside registry\/components/);
    });

    it("rejects a component whose Storybook folder contains unrelated files", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });
        fs.writeFileSync(
            path.join(repoRoot, "storybook/stories/components/camera-preview-tile/notes.md"),
            "preserve this file"
        );

        expect(() => createRemovalPlan({ repoRoot, name: "camera-preview-tile" })).toThrow(/unexpected entries/);
        expect(fs.existsSync(path.join(
            repoRoot,
            "storybook/stories/components/camera-preview-tile/notes.md"
        ))).toBe(true);
    });

    it("rejects unsafe file paths declared by a registry item", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });

        const uiButtonPath = path.join(
            repoRoot,
            "matrix-ui/registry/ui/button.tsx"
        );
        fs.writeFileSync(uiButtonPath, "shadcn-owned source");

        const manifestPath = path.join(
            repoRoot,
            "matrix-ui/registry/components/registry.json"
        );
        const manifest = readManifest(repoRoot, "components");

        // Retains the component namespace prefix but attempts directory traversal.
        manifest.items[0].files[0].path =
            "camera-preview-tile/../../ui/button.tsx";

        writeJson(manifestPath, manifest);

        expect(() =>
            createRemovalPlan({
                repoRoot,
                name: "camera-preview-tile"
            })
        ).toThrow(/unsafe path segment|outside its allowed directory/);

        // Verify the shadcn-owned UI source remains untouched.
        expect(fs.readFileSync(uiButtonPath, "utf8")).toBe(
            "shadcn-owned source"
        );
    });

    it("allows removal when a generated file was already manually deleted", () => {
        const repoRoot = createRepositoryFixture();
        addRegistryComponent({ repoRoot, name: "camera-preview-tile" });
        fs.rmSync(path.join(repoRoot, "tests/consumer-fixture/tests/components/camera-preview-tile.test.tsx"));

        const result = removeRegistryComponent({
            repoRoot,
            name: "camera-preview-tile",
            confirmed: true
        });

        expect(result.removed).toBe(true);
        expect(readManifest(repoRoot, "components").items).toHaveLength(0);
    });
});
