
/**
 * Matrix UI registry inventory and dependency graph.
 *
 * This module is intentionally filesystem-independent. The registry validator
 * owns manifest discovery and path safety; this module owns normalization and
 * dependency analysis.
 */

const INTERNAL_REGISTRY_PREFIX = "@matrix-ui/";
const EXTERNAL_URL_PATTERN = /^https:\/\//i;

function compareStrings(left, right) {
    return left.localeCompare(right, "en");
}

function normalizeRegistryDependency(value) {
    if (typeof value !== "string") return null;

    const dependency = value.trim();
    if (!dependency) return null;

    if (dependency.startsWith(INTERNAL_REGISTRY_PREFIX)) {
        const name = dependency.slice(INTERNAL_REGISTRY_PREFIX.length);

        if (!name || name.includes("/")) return null;

        return { kind: "internal", name, raw: dependency };
    }

    if (EXTERNAL_URL_PATTERN.test(dependency)) {
        return { kind: "external-url", value: dependency, raw: dependency };
    }

    // Preserve shadcn-compatible external registry references without
    // incorrectly treating them as local Matrix UI items.
    return { kind: "external-reference", value: dependency, raw: dependency };
}

function normalizeFiles(files, categoryDirectory, packageRoot) {
    if (!Array.isArray(files)) return [];

    return files
        .filter((file) => file && typeof file === "object")
        .map((file) => {
            const relativePath = typeof file.path === "string"
                ? file.path
                : null;

            const absolutePath = relativePath
                ? `${categoryDirectory}/${relativePath}`.replace(/\\/g, "/")
                : null;

            const packageRelativePath = absolutePath
                ? absolutePath
                    .replace(`${packageRoot.replace(/\\/g, "/")}/`, "")
                    .replace(/^\/+/, "")
                : null;

            return {
                path: packageRelativePath,
                type: typeof file.type === "string" ? file.type : null,
                target: typeof file.target === "string" ? file.target : null
            };
        })
        .sort((left, right) =>
            compareStrings(left.path ?? "", right.path ?? "")
        );
}

function stronglyConnectedComponents(nodes, adjacency) {
    let nextIndex = 0;
    const indices = new Map();
    const lowLinks = new Map();
    const stack = [];
    const onStack = new Set();
    const components = [];

    function connect(nodeId) {
        indices.set(nodeId, nextIndex);
        lowLinks.set(nodeId, nextIndex);
        nextIndex += 1;

        stack.push(nodeId);
        onStack.add(nodeId);

        for (const dependencyId of adjacency.get(nodeId) ?? []) {
            if (!indices.has(dependencyId)) {
                connect(dependencyId);
                lowLinks.set(
                    nodeId,
                    Math.min(lowLinks.get(nodeId), lowLinks.get(dependencyId))
                );
            } else if (onStack.has(dependencyId)) {
                lowLinks.set(
                    nodeId,
                    Math.min(lowLinks.get(nodeId), indices.get(dependencyId))
                );
            }
        }

        if (lowLinks.get(nodeId) !== indices.get(nodeId)) return;

        const component = [];
        let currentId;

        do {
            currentId = stack.pop();
            onStack.delete(currentId);
            component.push(currentId);
        } while (currentId !== nodeId);

        component.sort(compareStrings);

        const isSelfCycle =
            component.length === 1 &&
            (adjacency.get(component[0]) ?? []).includes(component[0]);

        if (component.length > 1 || isSelfCycle) {
            components.push(component);
        }
    }

    for (const node of nodes) {
        if (!indices.has(node.id)) connect(node.id);
    }

    return components.sort((left, right) =>
        compareStrings(left[0], right[0])
    );
}

function collectTransitiveDependencies(startId, adjacency) {
    const visited = new Set();
    const pending = [...(adjacency.get(startId) ?? [])];

    while (pending.length > 0) {
        const currentId = pending.shift();

        if (visited.has(currentId)) continue;
        visited.add(currentId);

        for (const dependencyId of adjacency.get(currentId) ?? []) {
            if (!visited.has(dependencyId)) pending.push(dependencyId);
        }
    }

    visited.delete(startId);
    return [...visited].sort(compareStrings);
}

/**
 * Creates a deterministic, normalized inventory from validated manifest
 * records. It does not read files or modify source manifests.
 *
 * @param {{
 *   itemRecords: Array<{
 *     category: string,
 *     categoryDirectory: string,
 *     item: Record<string, unknown>
 *   }>,
 *   packageRoot: string,
 *   parseDependencySpec: (value: unknown) =>
 *     | { packageName: string, version: string }
 *     | null
 * }} input
 */
export function createRegistryInventory({
    itemRecords,
    packageRoot,
    parseDependencySpec
}) {
    if (!Array.isArray(itemRecords)) {
        throw new TypeError("itemRecords must be an array.");
    }

    if (typeof packageRoot !== "string" || !packageRoot.trim()) {
        throw new TypeError("packageRoot must be a non-empty string.");
    }

    if (typeof parseDependencySpec !== "function") {
        throw new TypeError("parseDependencySpec must be a function.");
    }

    const issues = [];
    const missingDependencies = [];
    const duplicateNames = [];
    const items = [];

    for (const record of itemRecords) {
        const item = record.item;
        const name = typeof item.name === "string" ? item.name : "";
        const id = `${record.category}/${name || "<unnamed>"}`;
        const matrixMeta = item.meta?.matrix ?? {};

        const rawNpmDependencies = Array.isArray(item.dependencies)
            ? item.dependencies
            : [];

        const npmDependencyDetails = rawNpmDependencies.map((raw) => {
            const parsed = parseDependencySpec(raw);

            return {
                raw: typeof raw === "string" ? raw : String(raw),
                packageName: parsed?.packageName ?? null,
                version: parsed?.version ?? null
            };
        }).sort((left, right) => compareStrings(left.raw, right.raw));

        const npmDependencies = npmDependencyDetails
            .filter((dependency) => dependency.packageName && dependency.version)
            .map(({ packageName, version }) => ({ packageName, version }));

        const rawRegistryDependencies = Array.isArray(item.registryDependencies)
            ? item.registryDependencies
            : [];

        const normalizedRegistryDependencies = rawRegistryDependencies
            .map(normalizeRegistryDependency)
            .filter(Boolean);

        items.push({
            id,
            name,
            category: record.category,
            type: typeof item.type === "string" ? item.type : null,
            title: typeof item.title === "string" ? item.title : null,
            description: typeof item.description === "string"
                ? item.description
                : null,
            ownership: typeof matrixMeta.ownership === "string"
                ? matrixMeta.ownership
                : null,
            owner: typeof matrixMeta.owner === "string"
                ? matrixMeta.owner
                : null,
            lifecycle: typeof matrixMeta.lifecycle === "string"
                ? matrixMeta.lifecycle
                : null,
            files: normalizeFiles(
                item.files,
                record.categoryDirectory,
                packageRoot
            ),
            npmDependencies,
            registryDependencies: rawRegistryDependencies.filter(
                (dependency) => typeof dependency === "string"
            ),
            normalizedRegistryDependencies,
            npmDependencyDetails,
            internalDependencyNames: normalizedRegistryDependencies
                .filter((dependency) => dependency.kind === "internal")
                .map((dependency) => dependency.name)
                .sort(compareStrings),
            externalRegistryDependencies: normalizedRegistryDependencies
                .filter((dependency) => dependency.kind === "external-url")
                .map((dependency) => dependency.value)
                .sort(compareStrings),
            externalRegistryReferences: normalizedRegistryDependencies
                .filter((dependency) => dependency.kind === "external-reference")
                .map((dependency) => dependency.value)
                .sort(compareStrings),
            directDependencies: [],
            transitiveDependencies: []
        });
    }

    items.sort((left, right) => compareStrings(left.id, right.id));

    const itemsByName = new Map();

    for (const item of items) {
        if (itemsByName.has(item.name)) {
            duplicateNames.push(item.name);
            continue;
        }

        itemsByName.set(item.name, item);
    }

    const nodes = items.map(({ id, name, category, type }) => ({
        id,
        name,
        category,
        type
    }));

    const adjacency = new Map(items.map((item) => [item.id, []]));
    const edges = [];

    for (const item of items) {
        const directDependencies = [];

        for (const dependencyName of item.internalDependencyNames) {
            const dependencyItem = itemsByName.get(dependencyName);

            if (!dependencyItem) {
                const missing = {
                    itemId: item.id,
                    dependency: `${INTERNAL_REGISTRY_PREFIX}${dependencyName}`
                };

                missingDependencies.push(missing);
                issues.push(
                    `${item.id}: internal registry dependency '${missing.dependency}' does not exist.`
                );
                continue;
            }

            directDependencies.push(dependencyItem.id);

            edges.push({
                from: item.id,
                to: dependencyItem.id,
                kind: "registry"
            });
        }

        const uniqueDependencies = [...new Set(directDependencies)]
            .sort(compareStrings);

        adjacency.set(item.id, uniqueDependencies);
        item.directDependencies = uniqueDependencies;
    }

    edges.sort((left, right) =>
        compareStrings(
            `${left.from}->${left.to}`,
            `${right.from}->${right.to}`
        )
    );

    const cycles = stronglyConnectedComponents(nodes, adjacency);

    for (const cycle of cycles) {
        const isSelfDependency =
            cycle.length === 1 &&
            (adjacency.get(cycle[0]) ?? []).includes(cycle[0]);

        issues.push(
            isSelfDependency
                ? `${cycle[0]}: registry item cannot depend on itself.`
                : `Registry dependency cycle detected: ${cycle.join(" -> ")}.`
        );
    }

    for (const item of items) {
        item.transitiveDependencies = collectTransitiveDependencies(
            item.id,
            adjacency
        );
    }

    missingDependencies.sort((left, right) =>
        compareStrings(
            `${left.itemId}:${left.dependency}`,
            `${right.itemId}:${right.dependency}`
        )
    );

    const uniqueDuplicateNames = [...new Set(duplicateNames)].sort(compareStrings);

    for (const name of uniqueDuplicateNames) {
        issues.push(
            `Registry inventory: duplicate item name '${name}' prevents unambiguous dependency resolution.`
        );
    }

    return {
        schemaVersion: 1,
        itemCount: items.length,
        items,
        graph: {
            nodes,
            edges,
            cycles
        },
        diagnostics: {
            missingDependencies,
            duplicateNames: uniqueDuplicateNames,
            cycles
        },
        issues
    };
}
