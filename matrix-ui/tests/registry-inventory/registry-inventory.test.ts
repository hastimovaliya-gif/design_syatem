
import { describe, expect, it } from "vitest";
import path from "node:path";

import { createRegistryInventory } from "../../scripts/registry-inventory.mjs";

const PACKAGE_ROOT = path.resolve("matrix-ui");

function parseDependencySpec(value: unknown) {
    if (typeof value !== "string") return null;

    const separatorIndex = value.lastIndexOf("@");
    if (separatorIndex <= 0) return null;

    const packageName = value.slice(0, separatorIndex);
    const version = value.slice(separatorIndex + 1);

    if (!packageName || !version) return null;

    return { packageName, version };
}

function createItemRecord({
    category = "ui",
    name,
    dependencies = [],
    registryDependencies = [],
    files = [],
    type = "registry:ui"
}: {
    category?: string;
    name: string;
    dependencies?: string[];
    registryDependencies?: string[];
    files?: Array<Record<string, unknown>>;
    type?: string;
}) {
    return {
        category,
        categoryDirectory: path.join(PACKAGE_ROOT, "registry", category),
        item: {
            name,
            type,
            title: name,
            description: `${name} fixture`,
            dependencies,
            registryDependencies,
            files,
            meta: {
                matrix: {
                    ownership: "matrix-source",
                    owner: "matrix-ui-test",
                    lifecycle: "draft"
                }
            }
        }
    };
}

function createInventory(
    itemRecords: ReturnType<typeof createItemRecord>[]
) {
    return createRegistryInventory({
        itemRecords,
        packageRoot: PACKAGE_ROOT,
        parseDependencySpec
    });
}

describe("createRegistryInventory", () => {
    it("creates an empty inventory when no items are supplied", () => {
        const inventory = createInventory([]);

        expect(inventory.itemCount).toBe(0);
        expect(inventory.items).toEqual([]);
        expect(inventory.graph.nodes).toEqual([]);
        expect(inventory.graph.edges).toEqual([]);
        expect(inventory.graph.cycles).toEqual([]);
        expect(inventory.issues).toEqual([]);
    });

    it("normalizes registry item metadata and file paths", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                files: [
                    {
                        path: "button.tsx",
                        type: "registry:ui",
                        target: "@ui/button.tsx"
                    }
                ]
            })
        ]);

        expect(inventory.items[0]).toMatchObject({
            id: "ui/button",
            name: "button",
            category: "ui",
            type: "registry:ui",
            title: "button",
            ownership: "matrix-source",
            owner: "matrix-ui-test",
            lifecycle: "draft",
            files: [
                {
                    path: "registry/ui/button.tsx",
                    type: "registry:ui",
                    target: "@ui/button.tsx"
                }
            ]
        });
    });

    it("sorts normalized file paths deterministically", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                files: [
                    { path: "zebra.tsx", type: "registry:ui", target: "zebra.tsx" },
                    { path: "alpha.tsx", type: "registry:ui", target: "alpha.tsx" }
                ]
            })
        ]);

        expect(inventory.items[0].files.map((file) => file.path)).toEqual([
            "registry/ui/alpha.tsx",
            "registry/ui/zebra.tsx"
        ]);
    });

    it("normalizes npm dependency declarations", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                dependencies: [
                    "lucide-react@0.487.0",
                    "@base-ui/react@1.9.0"
                ]
            })
        ]);

        expect(inventory.items[0].npmDependencies).toEqual([
            { packageName: "@base-ui/react", version: "1.9.0" },
            { packageName: "lucide-react", version: "0.487.0" }
        ]);

        expect(inventory.items[0].npmDependencyDetails).toHaveLength(2);
    });

    it("resolves direct internal registry dependencies", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                registryDependencies: ["@matrix-ui/utils"]
            }),
            createItemRecord({
                category: "lib",
                name: "utils",
                type: "registry:lib"
            })
        ]);

        const button = inventory.items.find((item) => item.id === "ui/button");

        expect(button?.internalDependencyNames).toEqual(["utils"]);
        expect(button?.directDependencies).toEqual(["lib/utils"]);
        expect(inventory.graph.edges).toEqual([
            {
                from: "ui/button",
                to: "lib/utils",
                kind: "registry"
            }
        ]);
        expect(inventory.issues).toEqual([]);
    });

    it("resolves transitive registry dependencies", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                registryDependencies: ["@matrix-ui/utils"]
            }),
            createItemRecord({
                category: "lib",
                name: "utils",
                type: "registry:lib",
                registryDependencies: ["@matrix-ui/helpers"]
            }),
            createItemRecord({
                category: "lib",
                name: "helpers",
                type: "registry:lib"
            })
        ]);

        const button = inventory.items.find((item) => item.id === "ui/button");

        expect(button?.directDependencies).toEqual(["lib/utils"]);
        expect(button?.transitiveDependencies).toEqual([
            "lib/helpers",
            "lib/utils"
        ]);
    });

    it("reports missing internal registry dependencies", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                registryDependencies: ["@matrix-ui/missing-item"]
            })
        ]);

        expect(inventory.diagnostics.missingDependencies).toEqual([
            {
                itemId: "ui/button",
                dependency: "@matrix-ui/missing-item"
            }
        ]);

        expect(inventory.issues.join("\n")).toContain(
            "internal registry dependency '@matrix-ui/missing-item' does not exist"
        );
    });

    it("detects duplicate registry item names", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button"
            }),
            createItemRecord({
                category: "lib",
                name: "button",
                type: "registry:lib"
            })
        ]);

        expect(inventory.diagnostics.duplicateNames).toEqual(["button"]);
        expect(inventory.issues.join("\n")).toContain(
            "duplicate item name 'button'"
        );
    });

    it("detects self-dependencies", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                registryDependencies: ["@matrix-ui/button"]
            })
        ]);

        expect(inventory.diagnostics.cycles).toEqual([
            ["ui/button"]
        ]);

        expect(inventory.issues.join("\n")).toContain(
            "registry item cannot depend on itself"
        );
    });

    it("detects multi-item dependency cycles", () => {
        const inventory = createInventory([
            createItemRecord({
                name: "button",
                registryDependencies: ["@matrix-ui/utils"]
            }),
            createItemRecord({
                category: "lib",
                name: "utils",
                type: "registry:lib",
                registryDependencies: ["@matrix-ui/button"]
            })
        ]);

        expect(inventory.diagnostics.cycles).toEqual([
            ["lib/utils", "ui/button"]
        ]);

        expect(inventory.issues.join("\n")).toContain(
            "Registry dependency cycle detected"
        );
    });

    it("produces deterministic inventory regardless of input order", () => {
        const button = createItemRecord({
            name: "button",
            registryDependencies: ["@matrix-ui/utils"]
        });

        const utils = createItemRecord({
            category: "lib",
            name: "utils",
            type: "registry:lib"
        });

        const first = createInventory([button, utils]);
        const second = createInventory([utils, button]);

        expect(second.items).toEqual(first.items);
        expect(second.graph).toEqual(first.graph);
        expect(second.diagnostics).toEqual(first.diagnostics);
        expect(second.issues).toEqual(first.issues);
    });
});
