import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(SCRIPT_DIRECTORY, "..");
const REPOSITORY_ROOT = path.resolve(PACKAGE_ROOT, "..");
const DEFAULT_REGISTRY_DIRECTORY = path.join(PACKAGE_ROOT, "registry");
const DEFAULT_DIST_DIRECTORY = path.join(PACKAGE_ROOT, "dist/r");
const DEFAULT_OUTPUT_DIRECTORY = path.join(REPOSITORY_ROOT, "release-assets");

const REGISTRY_INDEX_FILE = "registry.json";
const RELEASE_MANIFEST_FILE = "release-manifest.json";
const REGISTRY_NAMESPACE_PREFIX = "@matrix-ui/";

// A higher rank is "more released". A channel includes every item at or above its minimum.
const LIFECYCLE_RANK = Object.freeze({ draft: 0, experimental: 1, stable: 2 });
const TAG_PATTERN = /^v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta)\.(\d+))?$/;
const PRERELEASE_CHANNEL_LIFECYCLE = Object.freeze({ alpha: "draft", beta: "experimental" });

function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`${label} could not be read as valid JSON at '${filePath}': ${error.message}`);
  }
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function isKnownLifecycle(value) {
  return typeof value === "string" && Object.hasOwn(LIFECYCLE_RANK, value);
}

/**
 * Maps a release tag to the lowest lifecycle that the release publishes.
 *
 *   v1.2.3          -> stable items only
 *   v1.2.3-beta.1   -> experimental and stable items
 *   v1.2.3-alpha.1  -> draft, experimental and stable items (everything)
 */
export function parseReleaseTag(tag) {
  const value = String(tag ?? "").trim();
  const match = TAG_PATTERN.exec(value);
  if (!match) {
    throw new Error(
      `Release tag '${value}' is not valid. Use vMAJOR.MINOR.PATCH (stable items), ` +
      "vMAJOR.MINOR.PATCH-beta.N (experimental and stable items) or " +
      "vMAJOR.MINOR.PATCH-alpha.N (all items)."
    );
  }

  const [, major, minor, patch, channel, number] = match;
  const baseVersion = `${major}.${minor}.${patch}`;
  return {
    tag: value,
    version: channel ? `${baseVersion}-${channel}.${number}` : baseVersion,
    prerelease: Boolean(channel),
    minLifecycle: channel ? PRERELEASE_CHANNEL_LIFECYCLE[channel] : "stable"
  };
}

/** Reads the lifecycle of every item from the canonical category manifests. */
export function loadLifecycleIndex(registryDirectory) {
  if (!fs.existsSync(registryDirectory)) {
    throw new Error(`Registry source directory does not exist: '${registryDirectory}'.`);
  }

  const index = new Map();
  const categories = fs.readdirSync(registryDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const category of categories) {
    const manifestPath = path.join(registryDirectory, category, "registry.json");
    if (!fs.existsSync(manifestPath)) continue;

    const manifest = readJson(manifestPath, `Category manifest '${category}'`);
    for (const item of manifest.items ?? []) {
      const lifecycle = item?.meta?.matrix?.lifecycle;
      if (!isKnownLifecycle(lifecycle)) {
        throw new Error(
          `Item '${item?.name}' in '${category}' has no valid meta.matrix.lifecycle (draft, experimental or stable).`
        );
      }
      if (index.has(item.name)) {
        throw new Error(`Item name '${item.name}' is registered more than once.`);
      }
      index.set(item.name, { lifecycle, category });
    }
  }

  return index;
}

/** Names of every item whose lifecycle is at or above the minimum, sorted. */
export function selectItemNames(lifecycleIndex, minLifecycle) {
  if (!isKnownLifecycle(minLifecycle)) {
    throw new Error(`Unknown lifecycle '${minLifecycle}'. Use draft, experimental or stable.`);
  }

  const minimumRank = LIFECYCLE_RANK[minLifecycle];
  return [...lifecycleIndex]
    .filter(([, details]) => LIFECYCLE_RANK[details.lifecycle] >= minimumRank)
    .map(([name]) => name)
    .sort();
}

/**
 * A consumer installs an item together with everything in registryDependencies.
 * If a published item depends on one that is not published, that install breaks.
 */
export function assertDependencyClosure(selectedNames, builtItems, lifecycleIndex = new Map()) {
  const selected = new Set(selectedNames);
  const problems = [];

  for (const name of selectedNames) {
    for (const dependency of builtItems.get(name)?.registryDependencies ?? []) {
      if (typeof dependency !== "string" || !dependency.startsWith(REGISTRY_NAMESPACE_PREFIX)) continue;

      const dependencyName = dependency.slice(REGISTRY_NAMESPACE_PREFIX.length);
      if (!selected.has(dependencyName)) {
        const lifecycle = lifecycleIndex.get(dependencyName)?.lifecycle ?? "unknown";
        problems.push(`  - ${name} depends on ${dependency} (${lifecycle}), which is not part of this release`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(
      "The release would not be self-contained:\n" +
      `${problems.join("\n")}\n` +
      "Promote those dependencies to the same lifecycle, or publish this release on a lower channel."
    );
  }
}

function readBuiltItems(distDirectory, names) {
  const items = new Map();
  for (const name of names) {
    const itemPath = path.join(distDirectory, `${name}.json`);
    if (!fs.existsSync(itemPath)) {
      throw new Error(`Built registry item '${name}.json' is missing from '${distDirectory}'. Run the registry build first.`);
    }

    const item = readJson(itemPath, `Built registry item '${name}'`);
    if (item.name !== name) {
      throw new Error(`Built file '${name}.json' declares the name '${item.name}'.`);
    }
    items.set(name, item);
  }
  return items;
}

function assertSafeOutputDirectory(outputDirectory, protectedDirectories) {
  const resolved = path.resolve(outputDirectory);
  if (resolved === path.parse(resolved).root) {
    throw new Error("Refusing to use a filesystem root as the output directory.");
  }

  for (const protectedDirectory of protectedDirectories) {
    const target = path.resolve(protectedDirectory);
    if (target === resolved || target.startsWith(`${resolved}${path.sep}`)) {
      throw new Error(
        `Refusing to clear '${resolved}' because it contains or equals '${target}'. Choose a separate output directory.`
      );
    }
  }
  return resolved;
}

export function prepareReleaseAssets({
  tag,
  minLifecycle,
  distDirectory = DEFAULT_DIST_DIRECTORY,
  registryDirectory = DEFAULT_REGISTRY_DIRECTORY,
  outputDirectory = DEFAULT_OUTPUT_DIRECTORY
} = {}) {
  let release;
  if (tag) {
    release = parseReleaseTag(tag);
    if (minLifecycle) release = { ...release, minLifecycle };
  } else if (minLifecycle) {
    // Dry run without a tag, for example a manual workflow run.
    release = { tag: null, version: null, prerelease: true, minLifecycle };
  } else {
    throw new Error("Provide a release tag (--tag) or a minimum lifecycle (--min-lifecycle).");
  }

  if (!fs.existsSync(distDirectory)) {
    throw new Error(`Built registry directory does not exist: '${distDirectory}'. Run the registry build first.`);
  }

  const lifecycleIndex = loadLifecycleIndex(registryDirectory);
  const selectedNames = selectItemNames(lifecycleIndex, release.minLifecycle);
  if (selectedNames.length === 0) {
    throw new Error(`No registry items have the '${release.minLifecycle}' lifecycle or higher, so there is nothing to release.`);
  }

  const builtItems = readBuiltItems(distDirectory, selectedNames);
  assertDependencyClosure(selectedNames, builtItems, lifecycleIndex);

  const selectedSet = new Set(selectedNames);
  const indexPath = path.join(distDirectory, REGISTRY_INDEX_FILE);
  let registryIndex = { name: "matrix-ui", items: [] };
  if (fs.existsSync(indexPath)) {
    registryIndex = readJson(indexPath, "Built registry index");
    const indexedNames = new Set((registryIndex.items ?? []).map((item) => item.name));
    const missing = selectedNames.filter((name) => !indexedNames.has(name));
    if (missing.length > 0) {
      throw new Error(`The built registry index is out of date; it does not list: ${missing.join(", ")}.`);
    }
    registryIndex = { ...registryIndex, items: registryIndex.items.filter((item) => selectedSet.has(item.name)) };
  }

  const output = assertSafeOutputDirectory(outputDirectory, [distDirectory, registryDirectory, REPOSITORY_ROOT]);
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });

  const manifestItems = [];
  for (const name of selectedNames) {
    const source = path.join(distDirectory, `${name}.json`);
    const target = path.join(output, `${name}.json`);
    fs.copyFileSync(source, target);
    manifestItems.push({
      name,
      type: builtItems.get(name).type,
      lifecycle: lifecycleIndex.get(name).lifecycle,
      sha256: sha256(fs.readFileSync(target))
    });
  }

  fs.writeFileSync(path.join(output, REGISTRY_INDEX_FILE), `${JSON.stringify(registryIndex, null, 2)}\n`);
  fs.writeFileSync(
    path.join(output, RELEASE_MANIFEST_FILE),
    `${JSON.stringify({
      schemaVersion: 1,
      name: registryIndex.name ?? "matrix-ui",
      tag: release.tag,
      version: release.version,
      prerelease: release.prerelease,
      minLifecycle: release.minLifecycle,
      itemCount: manifestItems.length,
      items: manifestItems
    }, null, 2)}\n`
  );

  return {
    release,
    outputDirectory: output,
    publishedNames: selectedNames,
    skippedNames: [...lifecycleIndex.keys()].filter((name) => !selectedSet.has(name)).sort()
  };
}

function writeGithubOutputs(summary) {
  if (!process.env.GITHUB_OUTPUT) return;
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    [
      `prerelease=${summary.release.prerelease}`,
      `min_lifecycle=${summary.release.minLifecycle}`,
      `item_count=${summary.publishedNames.length}`
    ].join("\n") + "\n"
  );
}

function main() {
  const { values } = parseArgs({
    options: {
      tag: { type: "string" },
      "min-lifecycle": { type: "string" },
      dist: { type: "string" },
      registry: { type: "string" },
      out: { type: "string" }
    }
  });

  const summary = prepareReleaseAssets({
    tag: values.tag,
    minLifecycle: values["min-lifecycle"],
    distDirectory: values.dist ? path.resolve(values.dist) : undefined,
    registryDirectory: values.registry ? path.resolve(values.registry) : undefined,
    outputDirectory: values.out ? path.resolve(values.out) : undefined
  });

  console.log(`[Matrix UI release] ${summary.release.tag ?? "dry run"}: publishing items at '${summary.release.minLifecycle}' or higher.`);
  console.log(`[Matrix UI release] Published ${summary.publishedNames.length} item(s); left out ${summary.skippedNames.length}.`);
  console.log(`[Matrix UI release] Assets written to ${summary.outputDirectory}`);
  writeGithubOutputs(summary);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(`\n[Matrix UI release] ${error.message}\n`);
    process.exitCode = 1;
  }
}