import { afterEach, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateRegistry, parseDependencySpec } from "../../scripts/validate-registry.mjs";

let repoRoot: string;
let paths: ReturnType<typeof createFixture>;

function writeJson(filePath: string, value: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function createFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "matrix-ui-validator-"));
  const packageRoot = path.join(root, "matrix-ui");
  const registryRoot = path.join(packageRoot, "registry");
  const uiManifest = path.join(registryRoot, "ui", "registry.json");
  const libManifest = path.join(registryRoot, "lib", "registry.json");
  const buttonSource = path.join(registryRoot, "ui", "button.tsx");
  const utilsSource = path.join(registryRoot, "lib", "utils.ts");
  const buttonStory = path.join(root, "storybook", "stories", "ui", "button", "button.stories.tsx");
  const buttonConsumerTest = path.join(root, "matrix-ui", "tests", "consumer-fixture", "tests", "installed-stories", "button.test.tsx");
  const storybookMain = path.join(root, "storybook", ".storybook", "main.ts");

  fs.mkdirSync(path.dirname(buttonSource), { recursive: true });
  fs.mkdirSync(path.dirname(utilsSource), { recursive: true });
  fs.mkdirSync(path.join(registryRoot, "components"), { recursive: true });
  fs.mkdirSync(path.join(registryRoot, "hooks"), { recursive: true });
  fs.mkdirSync(path.dirname(buttonStory), { recursive: true });
  fs.mkdirSync(path.dirname(storybookMain), { recursive: true });

  writeJson(path.join(packageRoot, "registry.json"), {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name: "matrix-ui",
    include: ["registry/ui/registry.json", "registry/lib/registry.json"]
  });

  writeJson(path.join(packageRoot, "registry-validation.config.json"), {
    hostPeerAllowlist: ["react", "react-dom"],
    ownershipPolicy: {
      allowedOwnership: ["matrix-source", "upstream-forward", "matrix-composition"],
      upstreamMirrorEligibleOwnership: "matrix-source",
      upstreamSyncProtectedOwnership: ["upstream-forward", "matrix-composition"],
      requiresExplicitAllowlist: true,
      requiresImmutableCommit: true
    }
  });

  writeJson(path.join(packageRoot, "tsconfig.json"), {
    compilerOptions: {
      baseUrl: ".",
      paths: {
        "@/components": ["registry/components"],
        "@/components/ui": ["registry/ui"],
        "@/lib": ["registry/lib"],
        "@/hooks": ["registry/hooks"],
        "@/ui": ["registry/ui"],
        "@/components/ui/*": ["registry/ui/*"],
        "@/components/*": ["registry/components/*"],
        "@/lib/*": ["registry/lib/*"],
        "@/hooks/*": ["registry/hooks/*"],
        "@/ui/*": ["registry/ui/*"]
      }
    }
  });

  fs.writeFileSync(storybookMain, [
    'import path from "node:path";',
    'const repoRoot = "fixture-root";',
    'const config = { resolve: { alias: [',
    '{ find: "@/components/ui", replacement: path.join(repoRoot, "matrix-ui/registry/ui") },',
    '{ find: "@/ui", replacement: path.join(repoRoot, "matrix-ui/registry/ui") },',
    '{ find: "@/components", replacement: path.join(repoRoot, "matrix-ui/registry/components") },',
    '{ find: "@/lib", replacement: path.join(repoRoot, "matrix-ui/registry/lib") },',
    '{ find: "@/hooks", replacement: path.join(repoRoot, "matrix-ui/registry/hooks") }',
    '] } };',
    'export default config;',
    ''
  ].join("\n"), "utf8");

  fs.writeFileSync(path.join(root, "pnpm-workspace.yaml"), [
    "packages:",
    "  - \"packages/*\"",
    "catalog:",
    "  \"@base-ui/react\": 1.9.0",
    "  clsx: 2.1.1",
    "  \"tailwind-merge\": 3.7.0",
    "  react: 19.3.1",
    "  \"react-dom\": 19.3.1",
    ""
  ].join("\n"), "utf8");

  writeJson(uiManifest, {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    items: [
      {
        name: "button",
        type: "registry:ui",
        title: "Button",
        description: "Fixture button.",
        dependencies: ["@base-ui/react@1.9.0"],
        registryDependencies: ["@matrix-ui/utils"],
        files: [
          {
            path: "button.tsx",
            type: "registry:ui",
            target: "@ui/button.tsx"
          }
        ],
        meta: {
          matrix: {
            owner: "matrix-ui",
            ownership: "matrix-source",
            lifecycle: "draft"
          }
        }
      }
    ]
  });

  writeJson(libManifest, {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    items: [
      {
        name: "utils",
        type: "registry:lib",
        title: "Utilities",
        description: "Fixture utilities.",
        dependencies: ["clsx@2.1.1", "tailwind-merge@3.7.0"],
        files: [
          {
            path: "utils.ts",
            type: "registry:lib",
            target: "@lib/utils.ts"
          }
        ],
        meta: {
          matrix: {
            owner: "matrix-ui",
            ownership: "matrix-source",
            lifecycle: "stable"
          }
        }
      },
      {
        name: "upstream-helper",
        type: "registry:lib",
        title: "Upstream Helper",
        description: "Fixture forwarder.",
        registryDependencies: ["https://example.com/r/v1.2.3/upstream-helper.json"],
        files: [],
        meta: {
          matrix: {
            owner: "matrix-ui",
            ownership: "upstream-forward",
            lifecycle: "stable"
          }
        }
      }
    ]
  });

  fs.writeFileSync(buttonSource, [
    'import * as React from "react";',
    'import { Button as ButtonPrimitive } from "@base-ui/react/button";',
    'import { cn } from "@/lib/utils";',
    "export function Button() { return <ButtonPrimitive className={cn(\"button\")} />; }",
    ""
  ].join("\n"), "utf8");

  fs.writeFileSync(utilsSource, [
    'import { clsx } from "clsx";',
    'import { twMerge } from "tailwind-merge";',
    "export function cn(...values: unknown[]) { return twMerge(clsx(values)); }",
    ""
  ].join("\n"), "utf8");

  fs.writeFileSync(buttonStory, [
    'import type { Meta, StoryObj } from "@storybook/react";',
    'import { Button } from "@/components/ui/button";',
    "const meta = { title: \"UI/Button\", component: Button } satisfies Meta<typeof Button>;",
    "export default meta;",
    "export const Default: StoryObj<typeof meta> = {};",
    ""
  ].join("\n"), "utf8");

  return {
    root,
    packageRoot,
    uiManifest,
    libManifest,
    buttonSource,
    utilsSource,
    buttonStory,
    buttonConsumerTest,
    storybookMain
  };
}

function getIssues() {
  return validateRegistry({ repoRoot }).issues;
}

beforeEach(() => {
  paths = createFixture();
  repoRoot = paths.root;
});

afterEach(() => {
  fs.rmSync(paths.root, { recursive: true, force: true });
});

describe("parseDependencySpec", () => {
  it("parses scoped package names using the final @ separator", () => {
    expect(parseDependencySpec("@base-ui/react@1.9.0")).toEqual({
      packageName: "@base-ui/react",
      version: "1.9.0"
    });
  });

  it("rejects unpinned and malformed dependency strings", () => {
    expect(parseDependencySpec("@base-ui/react")).toBeNull();
    expect(parseDependencySpec("react@^19.0.0")).toEqual({
      packageName: "react",
      version: "^19.0.0"
    });
    expect(parseDependencySpec("@/utils@1.0.0")).toBeNull();
  });
});

describe("validateRegistry", () => {
  it("accepts a valid registry fixture", () => {
    const result = validateRegistry({ repoRoot });
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.itemCount).toBe(3);
    expect(result.manifestCount).toBe(2);
  });

  it("accepts exact shadcn directory aliases paired with wildcard import aliases", () => {
    expect(getIssues()).toEqual([]);
  });

  it("rejects exact and wildcard aliases that target different registry folders", () => {
    const tsconfigPath = path.join(paths.packageRoot, "tsconfig.json");
    const tsconfig = readJson<{ compilerOptions: { paths: Record<string, string[]> } }>(tsconfigPath);
    tsconfig.compilerOptions.paths["@/ui"] = ["registry/components"];
    writeJson(tsconfigPath, tsconfig);

    expect(getIssues().join("\n")).toContain(
      "exact and wildcard mappings for alias '@/ui' must target the same registry category folder"
    );
  });

  it("requires Storybook to resolve the dedicated shadcn UI alias", () => {
    const mainSource = fs.readFileSync(paths.storybookMain, "utf8");
    fs.writeFileSync(
      paths.storybookMain,
      mainSource.replace(/\s*\{ find: "@\/ui",[^\n]+\n/, "\n"),
      "utf8"
    );

    expect(getIssues().join("\n")).toContain(
      "Storybook alias validation: missing alias '@/ui'"
    );
  });

  it("rejects TypeScript aliases when Storybook resolves them to different folders", () => {
    const mainSource = fs.readFileSync(paths.storybookMain, "utf8");
    fs.writeFileSync(
      paths.storybookMain,
      mainSource.replace("matrix-ui/registry/ui", "matrix-ui/registry/lib"),
      "utf8"
    );

    expect(getIssues().join("\n")).toContain("Storybook alias validation: '@\/components/ui' resolves to");
  });

  it("derives import routes from the Matrix UI TypeScript path aliases", () => {
    const tsconfigPath = path.join(paths.packageRoot, "tsconfig.json");
    const tsconfig = readJson<{ compilerOptions: { paths: Record<string, string[]> } }>(tsconfigPath);
    tsconfig.compilerOptions.paths["@/lib"] = ["registry/hooks"];
    tsconfig.compilerOptions.paths["@/lib/*"] = ["registry/hooks/*"];
    writeJson(tsconfigPath, tsconfig);

    expect(getIssues().join("\n")).toContain("Storybook alias validation: '@\/lib' resolves to");
  });

  it("rejects upstream-forward items that declare local source files", () => {
    const manifest = readJson<{ items: Array<Record<string, unknown>> }>(paths.libManifest);
    manifest.items[1].files = [{ path: "utils.ts", type: "registry:lib", target: "@lib/upstream-helper.ts" }];
    writeJson(paths.libManifest, manifest);

    expect(getIssues().join("\n")).toContain("upstream-forward items must not declare local source files");
  });

  it("rejects moving references for upstream-forward registry URLs", () => {
    const manifest = readJson<{ items: Array<{ registryDependencies: string[] }> }>(paths.libManifest);
    manifest.items[1].registryDependencies = ["https://example.com/r/latest/upstream-helper.json"];
    writeJson(paths.libManifest, manifest);

    expect(getIssues().join("\n")).toContain("must use an immutable version or commit path");
  });

  it("prevents weakening the future upstream synchronization ownership policy", () => {
    const configPath = path.join(paths.packageRoot, "registry-validation.config.json");
    const config = readJson<{ ownershipPolicy: { upstreamSyncProtectedOwnership: string[] } }>(configPath);
    config.ownershipPolicy.upstreamSyncProtectedOwnership = ["matrix-composition"];
    writeJson(configPath, config);

    expect(getIssues().join("\n")).toContain("upstream-forward and matrix-composition must remain protected");
  });

  it("rejects category manifest links that escape the Matrix UI package", () => {
    const outsideDirectory = path.join(paths.root, "outside-manifest");
    const outsideManifest = path.join(outsideDirectory, "registry.json");
    const libraryDirectory = path.dirname(paths.libManifest);

    writeJson(outsideManifest, { items: [] });

    fs.rmSync(libraryDirectory, {
      recursive: true,
      force: true
    });

    fs.symlinkSync(
      outsideDirectory,
      libraryDirectory,
      process.platform === "win32" ? "junction" : "dir"
    );

    expect(getIssues().join("\n")).toContain(
      "resolved manifest path escapes matrix-ui through a symlink"
    );
  });

  it("rejects duplicate item names across category manifests", () => {
    const manifest = readJson<{ items: Array<Record<string, unknown>> }>(paths.libManifest);
    manifest.items[0].name = "button";
    writeJson(paths.libManifest, manifest);

    expect(getIssues().join("\n")).toContain("duplicate registry item name 'button'");
  });

  it("rejects non-kebab-case item names", () => {
    const manifest = readJson<{ items: Array<Record<string, unknown>> }>(paths.uiManifest);
    manifest.items[0].name = "PrimaryButton";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("name must use lowercase kebab-case");
  });

  it("rejects source paths that escape the Matrix UI package", () => {
    const manifest = readJson<{ items: Array<{ files: Array<Record<string, unknown>> }> }>(paths.uiManifest);
    manifest.items[0].files[0].path = "../../../../outside.tsx";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("escapes matrix-ui");
  });

  it("requires relative imports to be included in the same item's files list", () => {
    fs.writeFileSync(path.join(path.dirname(paths.buttonSource), "private.ts"), "export const privateValue = true;\n");
    fs.appendFileSync(paths.buttonSource, 'import { privateValue } from "./private";\nvoid privateValue;\n');

    expect(getIssues().join("\n")).toContain("not declared in this item's files list");
  });

  it("requires Matrix alias imports to have matching registry dependencies", () => {
    const manifest = readJson<{ items: Array<{ registryDependencies: string[] }> }>(paths.uiManifest);
    manifest.items[0].registryDependencies = [];
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("requires registryDependencies to include '@matrix-ui/utils'");
  });

  it("rejects npm imports that are neither declared nor host-allowlisted", () => {
    fs.appendFileSync(paths.buttonSource, 'import { format } from "date-fns";\nvoid format;\n');

    expect(getIssues().join("\n")).toContain("npm import 'date-fns' is not declared");
  });

  it("allows any scoped package when its exact dependency is declared", () => {
    const workspacePath = path.join(repoRoot, "pnpm-workspace.yaml");
    fs.appendFileSync(workspacePath, '  "@example-org/application-sdk": 2.4.0\n', "utf8");

    const manifest = readJson<{ items: Array<{ dependencies: string[] }> }>(paths.uiManifest);
    manifest.items[0].dependencies.push("@example-org/application-sdk@2.4.0");
    writeJson(paths.uiManifest, manifest);

    fs.appendFileSync(
      paths.buttonSource,
      'import { createClient } from "@example-org/application-sdk";\nvoid createClient;\n',
      "utf8"
    );

    expect(getIssues()).toEqual([]);
  });

  it("rejects dependency ranges instead of exact versions", () => {
    const manifest = readJson<{ items: Array<{ dependencies: string[] }> }>(paths.uiManifest);
    manifest.items[0].dependencies[0] = "@base-ui/react@^1.9.0";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("must use an exact semantic version");
  });

  it("rejects exact dependency versions that differ from the pnpm catalog", () => {
    const manifest = readJson<{ items: Array<{ dependencies: string[] }> }>(paths.uiManifest);
    manifest.items[0].dependencies[0] = "@base-ui/react@1.8.0";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("does not match pnpm catalog version '1.9.0'");
  });

  it("rejects upstream registry URLs pinned to moving main or master branches", () => {
    const manifest = readJson<{ items: Array<{ registryDependencies: string[] }> }>(paths.uiManifest);
    manifest.items[0].registryDependencies.push("https://raw.githubusercontent.com/example/repo/main/registry.json");
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("moving upstream branch URL");
  });

  it("rejects Next.js imports", () => {
    fs.appendFileSync(paths.buttonSource, 'import { headers } from "next/headers";\nvoid headers;\n');

    expect(getIssues().join("\n")).toContain("Next.js imports are not allowed");
  });

  it("requires the convention-based Storybook story to import the canonical alias", () => {
    fs.writeFileSync(paths.buttonStory, 'export const Default = {};\n', "utf8");

    expect(getIssues().join("\n")).toContain("Storybook story must import the canonical source");
  });

  it("does not allow Storybook story paths in registry item metadata", () => {
    const manifest = readJson<{ items: Array<{ meta: Record<string, unknown> }> }>(paths.uiManifest);
    manifest.items[0].meta.storyPath = "storybook/stories/ui/button/button.stories.tsx";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain("Storybook story paths must not be published");
  });

  it("requires each root include to be an explicit category registry manifest", () => {
    const manifest = readJson<{ include: string[] }>(path.join(paths.packageRoot, "registry.json"));
    manifest.include[0] = "registry/ui/../ui/registry.json";
    writeJson(path.join(paths.packageRoot, "registry.json"), manifest);

    expect(getIssues().join("\n")).toContain("must reference an explicit supported category registry/registry.json");
  });

  it("returns the populated registry inventory only when requested", () => {
    const result = validateRegistry({ repoRoot, includeInventory: true });

    expect(result.inventory.itemCount).toBe(3);
    expect(result.inventory.items.map((item) => item.id)).toEqual([
      "lib/upstream-helper",
      "lib/utils",
      "ui/button"
    ]);

    const button = result.inventory.items.find((item) => item.id === "ui/button");
    expect(button?.files).toEqual([
      {
        path: "registry/ui/button.tsx",
        target: "@ui/button.tsx",
        type: "registry:ui"
      }
    ]);
    expect(button?.npmDependencies).toEqual([
      { packageName: "@base-ui/react", version: "1.9.0" }
    ]);
    expect(button?.registryDependencies).toEqual(["@matrix-ui/utils"]);

    expect(Object.hasOwn(validateRegistry({ repoRoot }), "inventory")).toBe(false);
  });

  it("allows draft UI items without installed-consumer tests", () => {
    expect(getIssues().join("\n")).not.toContain(
      "installed-consumer test"
    );
  });

  it("requires installed-consumer tests for experimental UI items", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "experimental";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain(
      "experimental UI/component items require an installed-consumer test"
    );
  });

  it("requires installed-consumer tests for stable UI items", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "stable";
    writeJson(paths.uiManifest, manifest);

    expect(getIssues().join("\n")).toContain(
      "stable UI/component items require an installed-consumer test"
    );
  });

  it("accepts experimental UI items with an installed-consumer test", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "experimental";
    writeJson(paths.uiManifest, manifest);

    fs.mkdirSync(path.dirname(paths.buttonConsumerTest), { recursive: true });
    fs.writeFileSync(
      paths.buttonConsumerTest,
      'import { it, expect } from "vitest";\nit("renders the installed button", () => { expect(true).toBe(true); });\n',
      "utf8"
    );

    expect(getIssues().join("\n")).not.toContain(
      "installed-consumer test"
    );
  });

  it("rejects empty installed-consumer test files for experimental UI items", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "experimental";
    writeJson(paths.uiManifest, manifest);

    fs.mkdirSync(path.dirname(paths.buttonConsumerTest), { recursive: true });
    fs.writeFileSync(paths.buttonConsumerTest, "", "utf8");

    expect(getIssues().join("\n")).toContain(
      "consumer test must declare at least one test() or it() case"
    );
  });

  it("rejects comment-only installed-consumer test files", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "experimental";
    writeJson(paths.uiManifest, manifest);

    fs.mkdirSync(path.dirname(paths.buttonConsumerTest), { recursive: true });
    fs.writeFileSync(paths.buttonConsumerTest, "// Consumer test pending\n", "utf8");

    expect(getIssues().join("\n")).toContain(
      "consumer test must declare at least one test() or it() case"
    );
  });

  it("rejects export-only installed-consumer test files", () => {
    const manifest = readJson<{
      items: Array<{ meta: { matrix: { lifecycle: string } } }>;
    }>(paths.uiManifest);

    manifest.items[0].meta.matrix.lifecycle = "experimental";
    writeJson(paths.uiManifest, manifest);

    fs.mkdirSync(path.dirname(paths.buttonConsumerTest), { recursive: true });
    fs.writeFileSync(paths.buttonConsumerTest, "export {};\n", "utf8");

    expect(getIssues().join("\n")).toContain(
      "consumer test must declare at least one test() or it() case"
    );
  });

});
