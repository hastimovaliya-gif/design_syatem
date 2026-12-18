import fs from "node:fs";
import path from "node:path";
import { builtinModules } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import semver from "semver";
import { createRegistryInventory } from "./registry-inventory.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PACKAGE_ROOT = path.resolve(SCRIPT_DIR, "..");
const DEFAULT_REPO_ROOT = path.resolve(DEFAULT_PACKAGE_ROOT, "..");
const ROOT_MANIFEST_RELATIVE_PATH = "registry.json";
const REGISTRY_DIRECTORY_NAME = "registry";
const CONFIG_FILE_NAME = "registry-validation.config.json";

const CATEGORY_TYPES = Object.freeze({
  base: "registry:base",
  fonts: "registry:font",
  ui: "registry:ui",
  blocks: "registry:block",
  components: "registry:component",
  hooks: "registry:hook",
  lib: "registry:lib",
  styles: "registry:style",
  pages: "registry:page"
});

const OWNERSHIP_VALUES = Object.freeze([
  "matrix-source",
  "upstream-forward",
  "matrix-composition"
]);

const LIFECYCLE_VALUES = Object.freeze([
  "draft",
  "experimental",
  "stable"
]);

const STORY_REQUIRED_LIFECYCLES = new Set(["experimental", "stable"]);
const CONSUMER_TEST_REQUIRED_LIFECYCLES = new Set(["experimental", "stable"]);

const EXPECTED_UPSTREAM_SYNC_POLICY = Object.freeze({
  upstreamMirrorEligibleOwnership: "matrix-source",
  upstreamSyncProtectedOwnership: ["upstream-forward", "matrix-composition"],
  requiresExplicitAllowlist: true,
  requiresImmutableCommit: true
});

const FILE_EXTENSIONS = [
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css",
  ".scss", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".woff", ".woff2"
];

const BUILTIN_MODULES = new Set(
  builtinModules.flatMap((name) => [name, `node:${name}`])
);

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWithinDirectory(parentDirectory, targetPath) {
  const relativePath = path.relative(parentDirectory, targetPath);
  return relativePath === "" || (
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath)
  );
}

function normalizePathForComparison(value) {
  const normalized = path.resolve(value);
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function readJsonFile(filePath, addIssue, label) {
  if (!fs.existsSync(filePath)) {
    addIssue(`${label}: file does not exist (${filePath}).`);
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    addIssue(`${label}: invalid JSON (${error.message}).`);
    return null;
  }
}

function stripYamlQuotes(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Reads the simple top-level `catalog:` mapping used by this repository.
 * The current pnpm workspace intentionally keeps the catalog flat.
 */
export function parsePnpmCatalog(yamlText) {
  const catalog = new Map();
  const lines = yamlText.split(/\r?\n/);
  let insideCatalog = false;

  for (const line of lines) {
    if (!insideCatalog) {
      if (/^catalog:\s*(?:#.*)?$/.test(line)) insideCatalog = true;
      continue;
    }

    if (line.trim() === "" || /^\s*#/.test(line)) continue;

    const indentation = line.match(/^ */)?.[0].length ?? 0;
    if (indentation === 0) break;
    if (indentation !== 2) continue;

    const match = line.match(/^ {2}(.+?):\s*(.+?)\s*(?:#.*)?$/);
    if (!match) continue;

    const packageName = stripYamlQuotes(match[1]);
    const version = stripYamlQuotes(match[2]);
    if (packageName && version) catalog.set(packageName, version);
  }

  return catalog;
}

/**
 * Splits npm dependency declarations at the last @, which is important for
 * scoped packages such as @base-ui/react@1.9.0.
 */
export function parseDependencySpec(specification) {
  if (typeof specification !== "string") return null;

  const value = specification.trim();
  const separatorIndex = value.lastIndexOf("@");
  const scopeSlashIndex = value.startsWith("@") ? value.indexOf("/") : -1;

  if (separatorIndex <= 0 || (value.startsWith("@") && separatorIndex <= scopeSlashIndex)) {
    return null;
  }

  const packageName = value.slice(0, separatorIndex);
  const version = value.slice(separatorIndex + 1);
  const validPackageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i;

  if (!packageName || !version || !validPackageName.test(packageName)) return null;
  return { packageName, version };
}

function getPackageNameFromImport(specifier) {
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  return specifier.split("/")[0];
}

function isRestrictedImport(specifier) {
  const lowerSpecifier = specifier.toLowerCase();
  const packageName = getPackageNameFromImport(lowerSpecifier);

  if (lowerSpecifier.startsWith("node:") || BUILTIN_MODULES.has(lowerSpecifier)) {
    return "Node.js built-in modules are not allowed in installable registry source";
  }

  if (packageName === "next" || packageName.startsWith("next/")) {
    return "Next.js imports are not allowed in Matrix UI registry source";
  }

  if (packageName === "server-only") {
    return "server-only imports are not allowed in Matrix UI registry source";
  }

  if (lowerSpecifier === "react-dom/server" || lowerSpecifier.startsWith("react-dom/server/")) {
    return "React server-rendering imports are not allowed in Matrix UI registry source";
  }

  return null;
}

function collectImportSpecifiers(sourceText, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const scriptKind = extension === ".tsx"
    ? ts.ScriptKind.TSX
    : extension === ".jsx"
      ? ts.ScriptKind.JSX
      : extension === ".js" || extension === ".mjs" || extension === ".cjs"
        ? ts.ScriptKind.JS
        : ts.ScriptKind.TS;

  const sourceFile = ts.createSourceFile(
    filePath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    scriptKind
  );
  const specifiers = [];

  function addLiteral(node) {
    if (node && ts.isStringLiteralLike(node)) specifiers.push(node.text);
  }

  function visit(node) {
    if (ts.isImportDeclaration(node)) addLiteral(node.moduleSpecifier);
    if (ts.isExportDeclaration(node)) addLiteral(node.moduleSpecifier);

    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      addLiteral(node.argument.literal);
    }

    if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const expression = node.expression;
      const isDynamicImport = expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire = ts.isIdentifier(expression) && expression.text === "require";
      if (isDynamicImport || isRequire) addLiteral(node.arguments[0]);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return specifiers;
}

function resolveRelativeImport(importingFile, specifier) {
  const cleanSpecifier = specifier.split(/[?#]/, 1)[0];
  const resolvedBase = path.resolve(path.dirname(importingFile), cleanSpecifier);
  const candidates = [resolvedBase];

  if (!path.extname(resolvedBase)) {
    for (const extension of FILE_EXTENSIONS) candidates.push(`${resolvedBase}${extension}`);
  }

  for (const candidate of [...candidates]) {
    for (const extension of FILE_EXTENSIONS) {
      candidates.push(path.join(candidate, `index${extension}`));
    }
  }

  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return fs.realpathSync(candidate);
    } catch {
      // Try the next supported extension/index candidate.
    }
  }

  return null;
}

function getObjectProperty(objectLiteral, propertyName) {
  if (!ts.isObjectLiteralExpression(objectLiteral)) return null;
  return objectLiteral.properties.find((property) => {
    if (!ts.isPropertyAssignment(property)) return false;
    const name = property.name;
    return (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) && name.text === propertyName;
  }) ?? null;
}

function getStringLiteral(node) {
  return node && ts.isStringLiteralLike(node) ? node.text : null;
}

/**
 * TypeScript paths in matrix-ui/tsconfig.json are the canonical alias map.
 * The target must resolve directly to one registry category folder.
 */
function readTypeScriptAliases(packageRoot, addIssue) {
  const tsconfigPath = path.join(packageRoot, "tsconfig.json");
  const tsconfig = readJsonFile(tsconfigPath, addIssue, "Matrix UI TypeScript configuration");
  const paths = tsconfig?.compilerOptions?.paths;
  if (!isObject(paths)) {
    addIssue("Matrix UI TypeScript configuration: compilerOptions.paths must define the canonical consumer aliases.");
    return [];
  }

  const registryDirectory = path.resolve(packageRoot, REGISTRY_DIRECTORY_NAME);
  const aliases = [];
  const aliasDefinitions = new Map();

  for (const [aliasPattern, targets] of Object.entries(paths)) {
    if (!aliasPattern.startsWith("@/")) continue;

    const isWildcard = aliasPattern.endsWith("/*");
    const aliasRoot = isWildcard ? aliasPattern.slice(0, -2) : aliasPattern;
    const hasUnsupportedAliasWildcard = aliasPattern.includes("*") && !isWildcard;

    if (
      hasUnsupportedAliasWildcard ||
      !Array.isArray(targets) ||
      targets.length !== 1 ||
      typeof targets[0] !== "string"
    ) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' must use one exact directory target or one matching '*' path target.`);
      continue;
    }

    const targetPattern = targets[0].replace(/\\/g, "/");
    const targetHasWildcard = targetPattern.endsWith("/*");
    if (targetHasWildcard !== isWildcard || (targetPattern.includes("*") && !targetHasWildcard)) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' must pair an exact alias with an exact directory target, or a '/*' alias with a matching '/*' target.`);
      continue;
    }

    const targetDirectoryPattern = targetHasWildcard
      ? targetPattern.slice(0, -2)
      : targetPattern;
    const targetDirectory = path.resolve(packageRoot, targetDirectoryPattern);

    if (!isWithinDirectory(registryDirectory, targetDirectory)) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' target must remain inside matrix-ui/registry.`);
      continue;
    }
    if (!fs.existsSync(targetDirectory) || !fs.statSync(targetDirectory).isDirectory()) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' target directory does not exist.`);
      continue;
    }

    const registryRealPath = fs.realpathSync(registryDirectory);
    const targetRealPath = fs.realpathSync(targetDirectory);
    if (!isWithinDirectory(registryRealPath, targetRealPath)) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' resolves outside matrix-ui/registry through a symlink.`);
      continue;
    }

    const relativeTarget = path.relative(registryDirectory, targetDirectory).split(path.sep).join("/");
    const targetSegments = relativeTarget.split("/").filter(Boolean);
    if (targetSegments.length !== 1 || !Object.hasOwn(CATEGORY_TYPES, targetSegments[0])) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasPattern}' must target one supported registry category folder.`);
      continue;
    }

    const category = targetSegments[0];
    const existingDefinition = aliasDefinitions.get(aliasRoot);
    if (existingDefinition) {
      if (normalizePathForComparison(existingDefinition.targetDirectory) !== normalizePathForComparison(targetDirectory)) {
        addIssue(`Matrix UI TypeScript configuration: exact and wildcard mappings for alias '${aliasRoot}' must target the same registry category folder.`);
        continue;
      }
      existingDefinition.hasWildcard ||= isWildcard;
    } else {
      aliasDefinitions.set(aliasRoot, {
        targetDirectory,
        category,
        hasWildcard: isWildcard
      });
    }

    // Exact aliases are required by the shadcn CLI to resolve its configured
    // directory roots. Wildcard aliases drive Matrix UI source-import routing.
    if (isWildcard) {
      aliases.push({
        prefix: `${aliasRoot}/`,
        category,
        targetDirectory,
        aliasPattern
      });
    }
  }

  for (const [aliasRoot, definition] of aliasDefinitions) {
    if (!definition.hasWildcard) {
      addIssue(`Matrix UI TypeScript configuration: alias '${aliasRoot}' must also define a matching '${aliasRoot}/*' import mapping.`);
    }
  }

  if (aliases.length === 0) {
    addIssue("Matrix UI TypeScript configuration: no supported @/ registry aliases were found.");
  }

  return aliases.sort((left, right) => right.prefix.length - left.prefix.length);
}

function resolveStorybookReplacement(expression, repoRoot) {
  if (!ts.isCallExpression(expression) || !ts.isPropertyAccessExpression(expression.expression)) return null;
  const callName = expression.expression.name.text;
  const receiver = expression.expression.expression;
  if (!ts.isIdentifier(receiver) || receiver.text !== "path" || !["join", "resolve"].includes(callName)) return null;

  const [baseArgument, ...segments] = expression.arguments;
  if (!baseArgument || !ts.isIdentifier(baseArgument) || baseArgument.text !== "repoRoot") return null;
  const stringSegments = segments.map(getStringLiteral);
  if (stringSegments.some((segment) => segment === null)) return null;
  return path[callName](repoRoot, ...stringSegments);
}

/**
 * Storybook must resolve the same aliases to the same canonical source folders
 * declared in matrix-ui/tsconfig.json.
 */
function validateStorybookAliasParity(repoRoot, packageRoot, aliases, addIssue) {
  const mainPath = path.join(repoRoot, "storybook", ".storybook", "main.ts");
  if (!fs.existsSync(mainPath)) {
    addIssue(`Storybook alias validation: configuration does not exist (${path.relative(repoRoot, mainPath)}).`);
    return;
  }

  const sourceFile = ts.createSourceFile(
    mainPath,
    fs.readFileSync(mainPath, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const storybookAliases = new Map();

  function visit(node) {
    if (ts.isPropertyAssignment(node) && ((ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name)) && node.name.text === "alias") && ts.isArrayLiteralExpression(node.initializer)) {
      for (const element of node.initializer.elements) {
        if (!ts.isObjectLiteralExpression(element)) continue;
        const findProperty = getObjectProperty(element, "find");
        const replacementProperty = getObjectProperty(element, "replacement");
        if (!findProperty || !replacementProperty) continue;

        const findValue = getStringLiteral(findProperty.initializer);
        if (!findValue || !findValue.startsWith("@/")) continue;
        const prefix = findValue.endsWith("/") ? findValue : `${findValue}/`;
        const resolvedReplacement = resolveStorybookReplacement(replacementProperty.initializer, repoRoot);
        if (!resolvedReplacement) {
          addIssue(`Storybook alias '${findValue}' must use path.join(repoRoot, ...) or path.resolve(repoRoot, ...) so its target can be verified.`);
          continue;
        }
        if (storybookAliases.has(prefix)) {
          addIssue(`Storybook alias '${prefix}' is declared more than once.`);
          continue;
        }
        storybookAliases.set(prefix, path.resolve(resolvedReplacement));
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  if (storybookAliases.size === 0) {
    addIssue("Storybook alias validation: no @/ aliases were found in storybook/.storybook/main.ts.");
    return;
  }

  const expectedPrefixes = new Set(aliases.map((alias) => alias.prefix));
  for (const alias of aliases) {
    const actualTarget = storybookAliases.get(alias.prefix);
    if (!actualTarget) {
      addIssue(`Storybook alias validation: missing alias '${alias.prefix.slice(0, -1)}' declared in matrix-ui/tsconfig.json.`);
      continue;
    }

    const expectedTarget = path.resolve(packageRoot, path.relative(packageRoot, alias.targetDirectory));
    if (normalizePathForComparison(actualTarget) !== normalizePathForComparison(expectedTarget)) {
      addIssue(`Storybook alias validation: '${alias.prefix.slice(0, -1)}' resolves to '${actualTarget}' but TypeScript maps it to '${expectedTarget}'.`);
    }
  }

  for (const prefix of storybookAliases.keys()) {
    if (!expectedPrefixes.has(prefix)) {
      addIssue(`Storybook alias validation: '${prefix.slice(0, -1)}' is not declared in matrix-ui/tsconfig.json.`);
    }
  }
}

function findAliasRoute(specifier, aliases) {
  return aliases.find(({ prefix }) => specifier.startsWith(prefix)) ?? null;
}

function hasStoryMetadata(value) {
  if (Array.isArray(value)) return value.some(hasStoryMetadata);
  if (!isObject(value)) return typeof value === "string" && /storybook[\\/]stories/i.test(value);

  return Object.entries(value).some(([key, child]) => {
    if (/^story(?:path|file|url)?$/i.test(key)) return true;
    return hasStoryMetadata(child);
  });
}

function readConfig(configPath, addIssue) {
  const config = readJsonFile(configPath, addIssue, "Registry validator configuration");
  if (!isObject(config)) {
    return { hostPeerAllowlist: [], ownershipPolicy: { allowedOwnership: [] } };
  }

  const hostPeerAllowlist = Array.isArray(config.hostPeerAllowlist)
    ? config.hostPeerAllowlist.filter((value) => typeof value === "string" && value.trim())
    : [];
  const ownershipPolicy = isObject(config.ownershipPolicy) ? config.ownershipPolicy : {};

  if (!Array.isArray(config.hostPeerAllowlist)) {
    addIssue("Registry validator configuration: hostPeerAllowlist must be an array.");
  }
  if (!Array.isArray(ownershipPolicy.allowedOwnership) || OWNERSHIP_VALUES.some((value) => !ownershipPolicy.allowedOwnership.includes(value)) || ownershipPolicy.allowedOwnership.length !== OWNERSHIP_VALUES.length) {
    addIssue("Registry validator configuration: ownershipPolicy.allowedOwnership must contain exactly matrix-source, upstream-forward and matrix-composition.");
  }
  if (ownershipPolicy.upstreamMirrorEligibleOwnership !== EXPECTED_UPSTREAM_SYNC_POLICY.upstreamMirrorEligibleOwnership) {
    addIssue("Registry validator configuration: only matrix-source may be eligible for an explicitly allowlisted upstream mirror.");
  }
  const protectedValues = ownershipPolicy.upstreamSyncProtectedOwnership;
  if (!Array.isArray(protectedValues) || protectedValues.length !== EXPECTED_UPSTREAM_SYNC_POLICY.upstreamSyncProtectedOwnership.length || EXPECTED_UPSTREAM_SYNC_POLICY.upstreamSyncProtectedOwnership.some((value) => !protectedValues.includes(value))) {
    addIssue("Registry validator configuration: upstream-forward and matrix-composition must remain protected from upstream source synchronization.");
  }
  for (const key of ["requiresExplicitAllowlist", "requiresImmutableCommit"]) {
    if (ownershipPolicy[key] !== true) {
      addIssue(`Registry validator configuration: ownershipPolicy.${key} must remain true.`);
    }
  }

  return { hostPeerAllowlist, ownershipPolicy };
}

function readCatalog(repoRoot, addIssue) {
  const workspacePath = path.join(repoRoot, "pnpm-workspace.yaml");
  if (!fs.existsSync(workspacePath)) {
    addIssue(`pnpm catalog: workspace file does not exist (${workspacePath}).`);
    return new Map();
  }

  const catalog = parsePnpmCatalog(fs.readFileSync(workspacePath, "utf8"));
  if (catalog.size === 0) addIssue("pnpm catalog: no entries were found under the top-level catalog section.");
  return catalog;
}

function addDependencyIssues(item, itemLabel, catalog, dependencyNames, addIssue) {
  if (item.dependencies === undefined) return;
  if (!Array.isArray(item.dependencies)) {
    addIssue(`${itemLabel}: dependencies must be an array of exact package@version strings.`);
    return;
  }

  for (const specification of item.dependencies) {
    const parsed = parseDependencySpec(specification);
    if (!parsed) {
      addIssue(`${itemLabel}: invalid dependency declaration '${String(specification)}'. Use package@x.y.z, including scoped names.`);
      continue;
    }

    if (semver.valid(parsed.version) !== parsed.version) {
      addIssue(`${itemLabel}: dependency '${specification}' must use an exact semantic version; ranges, tags and catalog: are prohibited.`);
      continue;
    }

    dependencyNames.add(parsed.packageName);
    const catalogVersion = catalog.get(parsed.packageName);
    if (!catalogVersion) {
      addIssue(`${itemLabel}: dependency '${parsed.packageName}' is missing from the root pnpm catalog.`);
    } else if (catalogVersion !== parsed.version) {
      addIssue(`${itemLabel}: dependency '${specification}' does not match pnpm catalog version '${catalogVersion}'.`);
    }
  }
}

function addRegistryDependencyIssues(item, itemLabel, allItemsByName, addIssue) {
  if (item.registryDependencies === undefined) return;
  if (!Array.isArray(item.registryDependencies)) {
    addIssue(`${itemLabel}: registryDependencies must be an array of registry item names or URLs.`);
    return;
  }

  for (const dependency of item.registryDependencies) {
    if (typeof dependency !== "string" || !dependency.trim()) {
      addIssue(`${itemLabel}: registryDependencies contains an empty or non-string value.`);
      continue;
    }

    if (dependency.startsWith("@matrix-ui/")) {
      const dependencyName = dependency.slice("@matrix-ui/".length);
      if (!dependencyName || dependencyName.includes("/")) {
        addIssue(`${itemLabel}: invalid Matrix registry dependency '${dependency}'.`);
      } else if (!allItemsByName.has(dependencyName)) {
        addIssue(`${itemLabel}: Matrix registry dependency '${dependency}' does not exist in the included category manifests.`);
      }
    }

    if (/(?:\/|#|[?&]ref=)(?:main|master)(?:\/|$|[?#&])/i.test(dependency)) {
      addIssue(`${itemLabel}: moving upstream branch URL '${dependency}' is prohibited; use an immutable tag or commit URL.`);
    }
  }
}

function validateOwnershipSemantics({ item, itemLabel, ownershipPolicy, addIssue }) {
  const ownership = item.meta?.matrix?.ownership;
  if (ownership !== "upstream-forward") return;

  if (Array.isArray(item.files) && item.files.length > 0) {
    addIssue(`${itemLabel}: upstream-forward items must not declare local source files; use matrix-source for locally owned/mirrored source.`);
  }

  const externalDependencies = Array.isArray(item.registryDependencies)
    ? item.registryDependencies.filter((value) => typeof value === "string" && /^https:\/\//i.test(value))
    : [];
  if (externalDependencies.length === 0) {
    addIssue(`${itemLabel}: upstream-forward items must declare an immutable external HTTPS registry item URL.`);
    return;
  }

  for (const dependency of externalDependencies) {
    let url;
    try {
      url = new URL(dependency);
    } catch {
      addIssue(`${itemLabel}: upstream-forward dependency '${dependency}' is not a valid absolute HTTPS URL.`);
      continue;
    }

    const pathSegments = url.pathname.split("/").filter(Boolean);
    const hasVersionOrCommit = pathSegments.some((segment) =>
      /^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(segment) || /^[0-9a-f]{40,64}$/i.test(segment)
    );
    const movingReference = pathSegments.some((segment) => ["main", "master", "latest"].includes(segment.toLowerCase())) ||
      ["main", "master", "latest"].includes((url.searchParams.get("ref") ?? "").toLowerCase());

    if (movingReference || !hasVersionOrCommit) {
      addIssue(`${itemLabel}: upstream-forward URL '${dependency}' must use an immutable version or commit path, not a moving branch/tag.`);
    }
    if (url.hash) {
      addIssue(`${itemLabel}: upstream-forward URL '${dependency}' must not contain a fragment.`);
    }
  }

  // The policy object is validated when configuration is loaded. It is passed
  // here to make this ownership rule explicitly dependent on platform policy.
  if (!Array.isArray(ownershipPolicy.upstreamSyncProtectedOwnership) || !ownershipPolicy.upstreamSyncProtectedOwnership.includes("upstream-forward")) {
    addIssue(`${itemLabel}: upstream-forward must remain protected from local upstream-source synchronization.`);
  }
}

function validateDeclaredFiles({
  item,
  itemLabel,
  categoryDirectory,
  packageRoot,
  addIssue
}) {
  const declaredFiles = new Set();
  const resolvedFiles = [];
  const isPreviewable = item.type === "registry:ui" || item.type === "registry:component";

  if (item.files === undefined) {
    if (isPreviewable) addIssue(`${itemLabel}: previewable component items must declare at least one file.`);
    return { declaredFiles, resolvedFiles };
  }

  if (!Array.isArray(item.files)) {
    addIssue(`${itemLabel}: files must be an array.`);
    return { declaredFiles, resolvedFiles };
  }

  if (item.files.length === 0 && isPreviewable) {
    addIssue(`${itemLabel}: previewable component items must declare at least one file.`);
  }

  for (const fileEntry of item.files) {
    if (!isObject(fileEntry) || typeof fileEntry.path !== "string" || !fileEntry.path.trim()) {
      addIssue(`${itemLabel}: every files entry must contain a non-empty relative path.`);
      continue;
    }

    if (path.isAbsolute(fileEntry.path)) {
      addIssue(`${itemLabel}: source file path '${fileEntry.path}' must be relative to its category manifest.`);
      continue;
    }

    const candidatePath = path.resolve(categoryDirectory, fileEntry.path);
    if (!isWithinDirectory(packageRoot, candidatePath)) {
      addIssue(`${itemLabel}: source file path '${fileEntry.path}' escapes matrix-ui.`);
      continue;
    }

    if (!fs.existsSync(candidatePath) || !fs.statSync(candidatePath).isFile()) {
      addIssue(`${itemLabel}: declared source file '${fileEntry.path}' does not exist.`);
      continue;
    }

    const realPath = fs.realpathSync(candidatePath);
    if (!isWithinDirectory(fs.realpathSync(packageRoot), realPath)) {
      addIssue(`${itemLabel}: declared source file '${fileEntry.path}' resolves outside matrix-ui.`);
      continue;
    }

    const comparisonPath = normalizePathForComparison(realPath);
    if (declaredFiles.has(comparisonPath)) {
      addIssue(`${itemLabel}: source file '${fileEntry.path}' is declared more than once.`);
      continue;
    }

    declaredFiles.add(comparisonPath);
    resolvedFiles.push(realPath);
  }

  return { declaredFiles, resolvedFiles };
}

function validateSourceImports({
  item,
  itemLabel,
  resolvedFiles,
  declaredFiles,
  packageRoot,
  dependencyNames,
  hostPeerAllowlist,
  importAliases,
  allItemsByCategoryAndName,
  addIssue
}) {
  const packageRootRealPath = fs.realpathSync(packageRoot);

  for (const sourceFile of resolvedFiles) {
    const extension = path.extname(sourceFile).toLowerCase();
    if (![".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].includes(extension)) continue;

    const sourceText = fs.readFileSync(sourceFile, "utf8");
    const specifiers = collectImportSpecifiers(sourceText, sourceFile);
    const sourceLabel = path.relative(packageRoot, sourceFile).split(path.sep).join("/");

    for (const specifier of specifiers) {
      const restrictedReason = isRestrictedImport(specifier);
      if (restrictedReason) {
        addIssue(`${itemLabel} (${sourceLabel}): '${specifier}' - ${restrictedReason}.`);
        continue;
      }

      if (specifier.startsWith(".")) {
        const importedFile = resolveRelativeImport(sourceFile, specifier);
        if (!importedFile) {
          addIssue(`${itemLabel} (${sourceLabel}): relative import '${specifier}' cannot be resolved.`);
          continue;
        }

        if (!isWithinDirectory(packageRootRealPath, importedFile)) {
          addIssue(`${itemLabel} (${sourceLabel}): relative import '${specifier}' resolves outside matrix-ui.`);
          continue;
        }

        if (!declaredFiles.has(normalizePathForComparison(importedFile))) {
          addIssue(`${itemLabel} (${sourceLabel}): relative import '${specifier}' resolves to a file not declared in this item's files list.`);
        }
        continue;
      }

      const aliasRoute = findAliasRoute(specifier, importAliases);
      if (aliasRoute) {
        const remainingPath = specifier.slice(aliasRoute.prefix.length);
        const dependencyName = remainingPath.split("/")[0];
        if (!dependencyName) {
          addIssue(`${itemLabel} (${sourceLabel}): Matrix alias import '${specifier}' does not identify a registry item.`);
          continue;
        }

        const itemKey = `${aliasRoute.category}:${dependencyName}`;
        if (!allItemsByCategoryAndName.has(itemKey)) {
          addIssue(`${itemLabel} (${sourceLabel}): Matrix alias import '${specifier}' does not resolve to an item in category '${aliasRoute.category}'.`);
        }

        const registryDependency = `@matrix-ui/${dependencyName}`;
        const declaredRegistryDependencies = Array.isArray(item.registryDependencies)
          ? item.registryDependencies
          : [];

        if (!declaredRegistryDependencies.includes(registryDependency)) {
          addIssue(`${itemLabel} (${sourceLabel}): Matrix alias import '${specifier}' requires registryDependencies to include '${registryDependency}'.`);
        }
        continue;
      }

      if (specifier.startsWith("@/")) {
        addIssue(`${itemLabel} (${sourceLabel}): unsupported Matrix alias '${specifier}'. Add an approved alias mapping before using it.`);
        continue;
      }

      if (specifier.startsWith("@matrix-ui/")) {
        addIssue(`${itemLabel} (${sourceLabel}): import '${specifier}' must use the consumer alias, not the registry namespace.`);
        continue;
      }

      if (specifier.startsWith("/")) {
        addIssue(`${itemLabel} (${sourceLabel}): absolute import '${specifier}' is not allowed in registry source.`);
        continue;
      }

      const packageName = getPackageNameFromImport(specifier);
      if (!dependencyNames.has(packageName) && !hostPeerAllowlist.has(packageName)) {
        addIssue(`${itemLabel} (${sourceLabel}): npm import '${specifier}' is not declared in dependencies and is not in the host peer allowlist.`);
      }
    }
  }
}

function validateStory({ repoRoot, category, item, itemLabel, importAliases, addIssue }) {
  if (category !== "ui" && category !== "components") return;

  const lifecycle = item.meta?.matrix?.lifecycle;

  // Invalid or missing lifecycle values are reported by the manifest metadata
  // validation. Avoid producing a second, misleading Storybook error for them.
  if (!LIFECYCLE_VALUES.includes(lifecycle)) return;

  const storyPath = path.join(
    repoRoot,
    "storybook",
    "stories",
    category,
    item.name,
    `${item.name}.stories.tsx`
  );
  const storyExists = fs.existsSync(storyPath) && fs.statSync(storyPath).isFile();

  if (!storyExists) {
    if (STORY_REQUIRED_LIFECYCLES.has(lifecycle)) {
      addIssue(`${itemLabel}: expected Storybook story is missing at '${path.relative(repoRoot, storyPath).split(path.sep).join("/")}'.`);
    }
    return;
  }

  // Draft stories are optional, but any story that exists must still point to
  // the canonical registry source through the configured category alias.
  const sourceText = fs.readFileSync(storyPath, "utf8");
  const specifiers = collectImportSpecifiers(sourceText, storyPath);
  const aliasRoute = importAliases.find((alias) => alias.category === category);
  if (!aliasRoute) {
    addIssue(`${itemLabel}: no canonical TypeScript alias exists for Storybook category '${category}'.`);
    return;
  }
  const expectedImport = `${aliasRoute.prefix}${item.name}`;

  if (!specifiers.includes(expectedImport)) {
    addIssue(`${itemLabel}: Storybook story must import the canonical source using '${expectedImport}'.`);
  }
}

function validateConsumerTest({ repoRoot, category, item, itemLabel, addIssue }) {
  if (category !== "ui" && category !== "components") return;

  const lifecycle = item.meta?.matrix?.lifecycle;

  // Invalid or non-required lifecycle values do not need consumer tests.
  if (!LIFECYCLE_VALUES.includes(lifecycle)) return;
  if (!CONSUMER_TEST_REQUIRED_LIFECYCLES.has(lifecycle)) return;

  const testPath = path.join(
    repoRoot,
    "matrix-ui",
    "tests",
    "consumer-fixture",
    "tests",
    "installed-stories",
    `${item.name}.test.tsx`
  );

  const testExists = fs.existsSync(testPath) && fs.statSync(testPath).isFile();

  if (!testExists) {
    addIssue(
      `${itemLabel}: ${lifecycle} UI/component items require an installed-consumer test at '${path.relative(repoRoot, testPath).split(path.sep).join("/")}'.`
    );
    return;
  }

  const testSource = fs.readFileSync(testPath, "utf8");
  const sourceFile = ts.createSourceFile(
    testPath,
    testSource,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );

  let hasTestCase = false;

  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      (node.expression.text === "test" || node.expression.text === "it")
    ) {
      hasTestCase = true;
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  if (!hasTestCase) {
    addIssue(
      `${itemLabel}: ${lifecycle} UI/component consumer test must declare at least one test() or it() case at '${path.relative(repoRoot, testPath).split(path.sep).join("/")}'.`
    );
  }
}

/**
 * @overload
 * @param {{ repoRoot?: string, includeInventory: true }} options
 * @returns {{ ok: boolean, issues: string[], itemCount: number, manifestCount: number, inventory: ReturnType<typeof createRegistryInventory> }}
 */
/**
 * @overload
 * @param {{ repoRoot?: string, includeInventory?: false }} [options]
 * @returns {{ ok: boolean, issues: string[], itemCount: number, manifestCount: number }}
 */
/**
 * @param {{ repoRoot?: string, includeInventory?: boolean }} [options]
 * @returns {{ ok: boolean, issues: string[], itemCount: number, manifestCount: number, inventory?: ReturnType<typeof createRegistryInventory> }}
 *
 * Runs Matrix UI-specific checks. The official shadcn CLI remains the schema
 * validator and is intentionally invoked separately by the package scripts.
 */
export function validateRegistry({ repoRoot = DEFAULT_REPO_ROOT, includeInventory = false } = {}) {
  const resolvedRepoRoot = path.resolve(repoRoot);
  const packageRoot = path.join(resolvedRepoRoot, "matrix-ui");
  const registryDirectory = path.join(packageRoot, REGISTRY_DIRECTORY_NAME);
  const issues = [];
  const addIssue = (message) => issues.push(message);

  if (!fs.existsSync(packageRoot)) {
    return {
      ok: false,
      issues: [`Matrix UI package directory does not exist (${packageRoot}).`],
      itemCount: 0,
      manifestCount: 0,
      ...(includeInventory
        ? {
          inventory: createRegistryInventory({
            itemRecords: [],
            packageRoot,
            parseDependencySpec
          })
        }
        : {})
    };
  }

  const config = readConfig(path.join(packageRoot, CONFIG_FILE_NAME), addIssue);
  const hostPeerAllowlist = new Set(config.hostPeerAllowlist);
  const importAliases = readTypeScriptAliases(packageRoot, addIssue);
  validateStorybookAliasParity(resolvedRepoRoot, packageRoot, importAliases, addIssue);
  const catalog = readCatalog(resolvedRepoRoot, addIssue);
  const rootManifestPath = path.join(packageRoot, ROOT_MANIFEST_RELATIVE_PATH);
  const rootManifest = readJsonFile(rootManifestPath, addIssue, "Root registry manifest");

  if (!isObject(rootManifest)) {
    return {
      ok: false,
      issues,
      itemCount: 0,
      manifestCount: 0,
      ...(includeInventory
        ? {
          inventory: createRegistryInventory({
            itemRecords: [],
            packageRoot,
            parseDependencySpec
          })
        }
        : {})
    };
  }

  if (rootManifest.name !== "matrix-ui") {
    addIssue(`Root registry manifest: expected name 'matrix-ui', received '${String(rootManifest.name)}'.`);
  }

  if (!Array.isArray(rootManifest.include)) {
    addIssue("Root registry manifest: include must be an array of explicit category registry.json paths.");
    return {
      ok: false,
      issues,
      itemCount: 0,
      manifestCount: 0,
      ...(includeInventory
        ? {
          inventory: createRegistryInventory({
            itemRecords: [],
            packageRoot,
            parseDependencySpec
          })
        }
        : {})
    };
  }

  const includedPaths = new Set();
  const categoryManifests = [];

  for (const includePath of rootManifest.include) {
    if (typeof includePath !== "string" || !includePath.trim()) {
      addIssue("Root registry manifest: include contains an empty or non-string entry.");
      continue;
    }

    const match = includePath.match(/^registry\/([^/]+)\/registry\.json$/);
    if (!match || !Object.hasOwn(CATEGORY_TYPES, match[1])) {
      addIssue(`Root registry manifest: '${includePath}' must reference an explicit supported category registry/registry.json.`);
      continue;
    }

    if (includedPaths.has(includePath)) {
      addIssue(`Root registry manifest: category manifest '${includePath}' is included more than once.`);
      continue;
    }
    includedPaths.add(includePath);

    const manifestPath = path.resolve(packageRoot, includePath);
    if (!isWithinDirectory(packageRoot, manifestPath)) {
      addIssue(`Root registry manifest: include path '${includePath}' escapes matrix-ui.`);
      continue;
    }
    if (!fs.existsSync(manifestPath)) {
      addIssue(`Category manifest '${includePath}': file does not exist (${manifestPath}).`);
      continue;
    }

    const packageRootRealPath = fs.realpathSync(packageRoot);
    const manifestRealPath = fs.realpathSync(manifestPath);
    if (!isWithinDirectory(packageRootRealPath, manifestRealPath)) {
      addIssue(`Category manifest '${includePath}': resolved manifest path escapes matrix-ui through a symlink.`);
      continue;
    }

    const manifest = readJsonFile(manifestRealPath, addIssue, `Category manifest '${includePath}'`);
    if (!isObject(manifest)) continue;

    const category = match[1];
    if (!Array.isArray(manifest.items)) {
      addIssue(`Category manifest '${includePath}': items must be an array.`);
      continue;
    }

    categoryManifests.push({
      category,
      manifestPath,
      categoryDirectory: path.dirname(manifestPath),
      items: manifest.items
    });
  }

  if (fs.existsSync(registryDirectory)) {
    for (const entry of fs.readdirSync(registryDirectory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const categoryManifestPath = `${REGISTRY_DIRECTORY_NAME}/${entry.name}/registry.json`;
      const absoluteManifestPath = path.join(
        registryDirectory,
        entry.name,
        "registry.json"
      );
      if (fs.existsSync(absoluteManifestPath) && !includedPaths.has(categoryManifestPath)) {
        addIssue(`Root registry manifest: existing category manifest '${categoryManifestPath}' is not included.`);
      }
    }
  }

  const allItemsByName = new Map();
  const allItemsByCategoryAndName = new Map();
  const itemRecords = [];

  for (const manifestRecord of categoryManifests) {
    for (const item of manifestRecord.items) {
      if (!isObject(item)) {
        addIssue(`Category manifest '${path.relative(packageRoot, manifestRecord.manifestPath)}': each item must be an object.`);
        continue;
      }

      const name = typeof item.name === "string" ? item.name : "";
      const itemLabel = `${manifestRecord.category}/${name || "<unnamed>"}`;

      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
        addIssue(`${itemLabel}: name must use lowercase kebab-case.`);
      }

      if (name && allItemsByName.has(name)) {
        const firstCategory = allItemsByName.get(name).category;
        addIssue(`${itemLabel}: duplicate registry item name '${name}' already exists in category '${firstCategory}'. Names must be globally unique.`);
      } else if (name) {
        allItemsByName.set(name, { category: manifestRecord.category, item });
      }

      if (name) allItemsByCategoryAndName.set(`${manifestRecord.category}:${name}`, item);

      const expectedType = CATEGORY_TYPES[manifestRecord.category];
      if (item.type !== expectedType) {
        addIssue(`${itemLabel}: expected type '${expectedType}' for category '${manifestRecord.category}', received '${String(item.type)}'.`);
      }

      const matrixMeta = item.meta?.matrix;
      if (!isObject(matrixMeta) || typeof matrixMeta.owner !== "string" || !matrixMeta.owner.trim()) {
        addIssue(`${itemLabel}: meta.matrix.owner is required.`);
      }
      if (!isObject(matrixMeta) || !config.ownershipPolicy.allowedOwnership?.includes(matrixMeta.ownership)) {
        addIssue(`${itemLabel}: meta.matrix.ownership must be one of the approved Matrix UI ownership values: matrix-source, upstream-forward or matrix-composition.`);
      }
      if (!isObject(matrixMeta) || !LIFECYCLE_VALUES.includes(matrixMeta.lifecycle)) {
        addIssue(`${itemLabel}: meta.matrix.lifecycle must be draft, experimental or stable.`);
      }

      if (item.meta && hasStoryMetadata(item.meta)) {
        addIssue(`${itemLabel}: Storybook story paths must not be published in registry item meta.`);
      }

      itemRecords.push({ ...manifestRecord, item, itemLabel });
    }
  }

  const inventory = includeInventory
    ? createRegistryInventory({
      itemRecords,
      packageRoot,
      parseDependencySpec
    })
    : undefined;

  for (const itemRecord of itemRecords) {
    const {
      category,
      categoryDirectory,
      item,
      itemLabel
    } = itemRecord;

    const dependencyNames = new Set();
    addDependencyIssues(item, itemLabel, catalog, dependencyNames, addIssue);
    addRegistryDependencyIssues(item, itemLabel, allItemsByName, addIssue);
    validateOwnershipSemantics({ item, itemLabel, ownershipPolicy: config.ownershipPolicy, addIssue });

    const { declaredFiles, resolvedFiles } = validateDeclaredFiles({
      item,
      itemLabel,
      categoryDirectory,
      packageRoot,
      addIssue
    });

    validateSourceImports({
      item,
      itemLabel,
      resolvedFiles,
      declaredFiles,
      packageRoot,
      dependencyNames,
      hostPeerAllowlist,
      importAliases,
      allItemsByCategoryAndName,
      addIssue
    });

    validateStory({
      repoRoot: resolvedRepoRoot,
      category,
      item,
      itemLabel,
      importAliases,
      addIssue
    });

    validateConsumerTest({
      repoRoot: resolvedRepoRoot,
      category,
      item,
      itemLabel,
      addIssue
    });
  }

  const result = {
    ok: issues.length === 0,
    issues,
    itemCount: itemRecords.length,
    manifestCount: categoryManifests.length
  };

  if (includeInventory) result.inventory = inventory;
  return result;
}

function runCli() {
  const result = validateRegistry();

  if (!result.ok) {
    console.error("\nMatrix UI registry validation failed:\n");
    for (const issue of result.issues) console.error(`  - ${issue}`);
    console.error(`\n${result.issues.length} issue(s) found across ${result.itemCount} item(s) and ${result.manifestCount} category manifest(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `Matrix UI registry validation passed: ${result.itemCount} item(s) across ${result.manifestCount} category manifest(s).`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
