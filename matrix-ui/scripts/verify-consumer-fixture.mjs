
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateRegistry } from "./validate-registry.mjs";
import { createConsumerInstallTransform } from "./consumer-fixture-transform.mjs";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDirectory, "../..");
const packageRoot = path.join(repoRoot, "matrix-ui");
const fixtureRoot = path.join(repoRoot, "tests", "consumer-fixture");

const registryConfigPath = path.join(packageRoot, "components.json");
const fixtureConfigPath = path.join(fixtureRoot, "components.json");

const fixtureUiDirectory = path.join(
  fixtureRoot,
  "src",
  "components",
  "ui"
);

const fixtureInventory = {
  targetPrefix: "@ui/",
  fixtureTargetDirectory: fixtureUiDirectory
};

function normalize(value) {
  return value.split(path.sep).join("/");
}

function readComponentsConfig(configPath, label) {
  if (!fs.existsSync(configPath)) {
    throw new Error(`${label} components.json not found: ${configPath}`);
  }

  const raw = fs.readFileSync(configPath, "utf8").replace(/^\uFEFF/, "");
  const config = JSON.parse(raw);

  if (typeof config.style !== "string" || !config.style.trim()) {
    throw new Error(`${label} components.json has no valid style.`);
  }

  if (typeof config.rsc !== "boolean") {
    throw new Error(`${label} components.json must define a boolean rsc value.`);
  }

  if (
    !config.aliases ||
    typeof config.aliases !== "object" ||
    Array.isArray(config.aliases)
  ) {
    throw new Error(`${label} components.json has no valid aliases object.`);
  }

  return config;
}

function collectFiles(directory) {
  if (!fs.existsSync(directory)) return [];

  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isSymbolicLink()) {
      throw new Error(`Symbolic links are not supported: ${absolutePath}`);
    }

    if (entry.isDirectory()) return collectFiles(absolutePath);
    if (entry.isFile()) return [absolutePath];

    return [];
  });
}

function verify() {
  const registryResult = validateRegistry({
    repoRoot,
    includeInventory: true
  });

  if (!registryResult.ok) {
    console.error("Registry validation failed:");

    for (const issue of registryResult.issues) {
      console.error(`  - ${issue}`);
    }

    return false;
  }

  if (!fs.existsSync(fixtureUiDirectory)) {
    console.error("Fixture UI directory does not exist.");
    return false;
  }

  const registryConfig = readComponentsConfig(
    registryConfigPath,
    "Registry"
  );

  const consumerConfig = readComponentsConfig(
    fixtureConfigPath,
    "Consumer fixture"
  );

  const installTransform = createConsumerInstallTransform(
    registryConfig,
    consumerConfig
  );

  const registryItems = registryResult.inventory.items;
  const expectedFiles = new Map();
  const issues = [];

  const uiItems = registryItems.filter(
    (entry) => entry.category === "ui"
  );

  for (const item of uiItems) {
    const itemName = item.name;

    for (const file of item.files) {
      if (!file.path || !file.target) {
        issues.push(`Invalid file metadata: ui/${itemName}`);
        continue;
      }

      if (!file.target.startsWith(fixtureInventory.targetPrefix)) {
        issues.push(
          `Unsupported fixture target '${file.target}' in ui/${itemName}`
        );
        continue;
      }

      const targetRelativePath = file.target.slice(
        fixtureInventory.targetPrefix.length
      );

      const sourcePath = path.resolve(packageRoot, file.path);
      const targetPath = path.resolve(
        fixtureInventory.fixtureTargetDirectory,
        targetRelativePath
      );

      const sourceRelative = path.relative(packageRoot, sourcePath);
      const targetRelative = path.relative(
        fixtureInventory.fixtureTargetDirectory,
        targetPath
      );

      if (
        sourceRelative.startsWith("..") ||
        path.isAbsolute(sourceRelative) ||
        targetRelative.startsWith("..") ||
        path.isAbsolute(targetRelative)
      ) {
        issues.push(`Unsafe path declared by ui/${itemName}`);
        continue;
      }

      const fixtureRelativePath = normalize(
        path.relative(fixtureRoot, targetPath)
      );

      if (expectedFiles.has(fixtureRelativePath)) {
        issues.push(`Duplicate fixture target: ${fixtureRelativePath}`);
        continue;
      }

      expectedFiles.set(fixtureRelativePath, {
        sourcePath,
        targetPath
      });
    }
  }

  // Compare installed files against the expected shadcn CLI output.
  for (const [relativePath, files] of expectedFiles) {
    if (!fs.existsSync(files.sourcePath)) {
      issues.push(`Missing registry source: ${relativePath}`);
      continue;
    }

    if (!fs.existsSync(files.targetPath)) {
      issues.push(`Missing installed fixture file: ${relativePath}`);
      continue;
    }


    const source = fs.readFileSync(files.sourcePath, "utf8");
    const installed = fs.readFileSync(files.targetPath, "utf8");

    const acceptedOutputs = installTransform.getAcceptedOutputs(source);

    if (!acceptedOutputs.includes(installed)) {
      issues.push(`Unexpected source difference: ${relativePath}`);
    }
  }

  // Detect additional files that are not declared by the registry.
  const actualFiles = collectFiles(fixtureUiDirectory);

  for (const actualPath of actualFiles) {
    const relativePath = normalize(path.relative(fixtureRoot, actualPath));

    if (!expectedFiles.has(relativePath)) {
      issues.push(`Unexpected fixture UI file: ${relativePath}`);
    }
  }

  if (issues.length > 0) {
    console.error("\nMatrix UI fixture verification failed:\n");

    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }

    console.error(`\n${issues.length} issue(s) found.`);
    return false;
  }

  console.log("\nMatrix UI fixture verification passed.");
  console.log(`Verified items: ${uiItems.length}`);
  console.log(`Verified files: ${expectedFiles.size}`);
  console.log(`Alias mapping rules: ${installTransform.aliasMappings.length}`);
  console.log(
    `RSC handling: ${consumerConfig.rsc
      ? "preserved"
      : "preserved or CLI-removed"
    }`
  );
  console.log(
    "All installed files match registry sources after permitted CLI transformations."
  );

  return true;
}

try {
  process.exitCode = verify() ? 0 : 1;
} catch (error) {
  console.error(
    "Matrix UI fixture verification error:",
    error instanceof Error ? error.message : error
  );

  process.exitCode = 1;
}