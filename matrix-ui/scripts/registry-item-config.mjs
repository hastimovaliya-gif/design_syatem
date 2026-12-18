import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_REPOSITORY_ROOT = path.resolve(SCRIPT_DIRECTORY, "../..");

export const COMPONENT_CATEGORY = Object.freeze({
  name: "component",
  title: "matrix-ui custom component",
  registryType: "registry:component",
  registryDirectory: "matrix-ui/registry/components",
  manifestPath: "matrix-ui/registry/components/registry.json",
  rootManifestInclude: "registry/components/registry.json",
  registryTarget: "@components",
  sourceImport: "@/components",
  storyDirectory: "storybook/stories/components",
  storyTitlePrefix: "Components",
  consumerTestDirectory: "tests/consumer-fixture/tests/components"
});

const WINDOWS_RESERVED_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export function validateComponentName(value) {
  if (typeof value !== "string") {
    throw new Error("Component name must be a string.");
  }

  const name = value.trim();
  if (!name) {
    throw new Error("Component name is required.");
  }

  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) {
    throw new Error(
      `Invalid component name '${value}'. Use lowercase kebab-case (for example: camera-preview-tile).`
    );
  }

  if (WINDOWS_RESERVED_NAMES.test(name)) {
    throw new Error(`Component name '${name}' is reserved by Windows.`);
  }

  return name;
}

export function toPascalCase(value) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

export function isPathInside(parentPath, candidatePath) {
  const relative = path.relative(parentPath, candidatePath);
  return relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative);
}

export function resolveSafePath(baseDirectory, relativePath, label) {
  if (typeof relativePath !== "string" || relativePath.length === 0) {
    throw new Error(`${label} must be a non-empty relative path.`);
  }

  if (relativePath.includes("\\") || path.posix.isAbsolute(relativePath)) {
    throw new Error(`${label} must use a repository-relative POSIX path.`);
  }

  const segments = relativePath.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error(`${label} contains an unsafe path segment.`);
  }

  const resolved = path.resolve(baseDirectory, ...segments);
  if (!isPathInside(baseDirectory, resolved)) {
    throw new Error(`${label} resolves outside its allowed directory.`);
  }

  return resolved;
}

export function ensureDirectoryWithin(repoRoot, relativePath, label) {
  const absolutePath = path.resolve(repoRoot, relativePath);
  if (!isPathInside(repoRoot, absolutePath)) {
    throw new Error(`${label} resolves outside the repository.`);
  }

  let currentPath = repoRoot;
  const relative = path.relative(repoRoot, absolutePath);
  for (const segment of relative.split(path.sep).filter(Boolean)) {
    currentPath = path.join(currentPath, segment);
    let stat;
    try {
      stat = fs.lstatSync(currentPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        throw new Error(`${label} does not exist: '${relativePath}'.`);
      }
      throw error;
    }

    if (stat.isSymbolicLink()) {
      throw new Error(`${label} contains a symbolic link: '${currentPath}'.`);
    }
    if (!stat.isDirectory()) {
      throw new Error(`${label} is not a directory: '${currentPath}'.`);
    }
  }

  const realRoot = fs.realpathSync(repoRoot);
  const realDirectory = fs.realpathSync(absolutePath);
  if (!isPathInside(realRoot, realDirectory)) {
    throw new Error(`${label} resolves outside the repository through a symlink.`);
  }

  return absolutePath;
}

export function inspectSafePath(baseDirectory, absolutePath, label) {
  if (!isPathInside(baseDirectory, absolutePath)) {
    throw new Error(`${label} resolves outside its allowed directory.`);
  }

  const relative = path.relative(baseDirectory, absolutePath);
  const segments = relative ? relative.split(path.sep) : [];
  let currentPath = baseDirectory;

  for (let index = 0; index < segments.length; index += 1) {
    currentPath = path.join(currentPath, segments[index]);
    let stat;
    try {
      stat = fs.lstatSync(currentPath);
    } catch (error) {
      if (error.code === "ENOENT") {
        return { exists: false, path: absolutePath };
      }
      throw error;
    }

    if (stat.isSymbolicLink()) {
      throw new Error(`${label} must not be a symbolic link: '${currentPath}'.`);
    }

    const isLast = index === segments.length - 1;
    if (!isLast && !stat.isDirectory()) {
      throw new Error(`${label} has a non-directory parent: '${currentPath}'.`);
    }

    if (isLast && !stat.isFile() && !stat.isDirectory()) {
      throw new Error(`${label} is not a regular file or directory: '${currentPath}'.`);
    }
  }

  return { exists: true, path: absolutePath, stat: fs.lstatSync(absolutePath) };
}

export function readJson(filePath, label) {
  let source;
  try {
    source = fs.readFileSync(filePath, "utf8");
  } catch (error) {
    throw new Error(`${label} could not be read at '${filePath}': ${error.message}`);
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    throw new Error(`${label} contains invalid JSON: ${error.message}`);
  }
}

export function loadRegistryContext(repoRoot = DEFAULT_REPOSITORY_ROOT) {
  const resolvedRepoRoot = fs.realpathSync(path.resolve(repoRoot));
  const matrixUiDirectory = ensureDirectoryWithin(
    resolvedRepoRoot,
    "matrix-ui",
    "Matrix UI package directory"
  );

  const rootManifestPath = path.join(matrixUiDirectory, "registry.json");
  const rootManifestEntry = inspectSafePath(matrixUiDirectory, rootManifestPath, "Root registry manifest");
  if (!rootManifestEntry.exists || !rootManifestEntry.stat.isFile()) {
    throw new Error("Root registry manifest does not exist or is not a regular file.");
  }

  const rootManifest = readJson(rootManifestPath, "Root registry manifest");
  if (!Array.isArray(rootManifest.include)) {
    throw new Error("Root registry manifest must contain an include array.");
  }
  if (!rootManifest.include.includes(COMPONENT_CATEGORY.rootManifestInclude)) {
    throw new Error(
      `Root registry manifest must explicitly include '${COMPONENT_CATEGORY.rootManifestInclude}'.`
    );
  }

  const registryDirectory = ensureDirectoryWithin(
    resolvedRepoRoot,
    COMPONENT_CATEGORY.registryDirectory,
    "Components registry directory"
  );
  const manifestPath = path.join(resolvedRepoRoot, COMPONENT_CATEGORY.manifestPath);
  const manifestEntry = inspectSafePath(registryDirectory, manifestPath, "Components category manifest");
  if (!manifestEntry.exists || !manifestEntry.stat.isFile()) {
    throw new Error("Components category manifest does not exist or is not a regular file.");
  }

  const manifestContents = fs.readFileSync(manifestPath, "utf8");
  const manifest = readJson(manifestPath, "Components category manifest");
  if (!Array.isArray(manifest.items)) {
    throw new Error("Components category manifest must contain an items array.");
  }

  const allItems = [];
  const registryRoot = path.join(matrixUiDirectory, "registry");
  for (const includePath of rootManifest.include) {
    if (typeof includePath !== "string" ||
      !/^registry\/[a-z0-9-]+\/registry\.json$/.test(includePath)) {
      throw new Error(`Root registry contains an unsupported include path: '${String(includePath)}'.`);
    }

    const includedPath = resolveSafePath(matrixUiDirectory, includePath, "Registry include");
    if (!isPathInside(registryRoot, includedPath)) {
      throw new Error(`Registry include '${includePath}' escapes the registry directory.`);
    }
    const includedEntry = inspectSafePath(registryRoot, includedPath, `Included manifest '${includePath}'`);
    if (!includedEntry.exists || !includedEntry.stat.isFile()) {
      throw new Error(`Included category manifest '${includePath}' does not exist.`);
    }

    const includedManifest = readJson(includedPath, `Category manifest '${includePath}'`);
    if (!Array.isArray(includedManifest.items)) {
      throw new Error(`Category manifest '${includePath}' must contain an items array.`);
    }
    allItems.push(...includedManifest.items);
  }

  return {
    repoRoot: resolvedRepoRoot,
    matrixUiDirectory,
    registryRoot,
    registryDirectory,
    rootManifest,
    manifestPath,
    manifest,
    manifestContents,
    allItems
  };
}

export function writeManifestAtomically(manifestPath, originalContents, nextContents) {
  const manifestStat = fs.lstatSync(manifestPath);
  if (manifestStat.isSymbolicLink() || !manifestStat.isFile()) {
    throw new Error("Components registry manifest must remain a regular file.");
  }

  const currentContents = fs.readFileSync(manifestPath, "utf8");
  if (currentContents !== originalContents) {
    throw new Error("Components registry manifest changed during the operation. No manifest changes were applied; rerun the command.");
  }

  const temporaryPath = `${manifestPath}.${process.pid}.${Date.now()}.tmp`;
  let temporaryCreated = false;
  try {
    fs.writeFileSync(temporaryPath, nextContents, { encoding: "utf8", flag: "wx" });
    temporaryCreated = true;

    // Re-check immediately before replacement to detect a concurrent manifest edit.
    if (fs.readFileSync(manifestPath, "utf8") !== originalContents) {
      throw new Error("Components registry manifest changed during the operation. No manifest changes were applied; rerun the command.");
    }

    fs.renameSync(temporaryPath, manifestPath);
    temporaryCreated = false;
  } finally {
    if (temporaryCreated) {
      try {
        fs.rmSync(temporaryPath, { force: true });
      } catch {
        // Preserve the original error.
      }
    }
  }
}
