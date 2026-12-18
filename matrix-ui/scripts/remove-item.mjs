import fs from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";

import {
  COMPONENT_CATEGORY,
  DEFAULT_REPOSITORY_ROOT,
  ensureDirectoryWithin,
  inspectSafePath,
  loadRegistryContext,
  resolveSafePath,
  validateComponentName,
  writeManifestAtomically
} from "./registry-item-config.mjs";

function describeEntry(repoRoot, entry, label) {
  return {
    label,
    path: path.relative(repoRoot, entry.path).split(path.sep).join("/"),
    exists: entry.exists,
    kind: entry.exists ? (entry.stat.isDirectory() ? "directory" : "file") : "missing"
  };
}

function inspectStoryDirectory(storyRoot, name) {
  const storyDirectory = path.join(storyRoot, name);
  const directoryEntry = inspectSafePath(storyRoot, storyDirectory, "Storybook component story directory");
  if (!directoryEntry.exists) {
    return { directory: storyDirectory, storyFile: path.join(storyDirectory, `${name}.stories.tsx`), exists: false };
  }
  if (!directoryEntry.stat.isDirectory()) {
    throw new Error(`Storybook story path is not a directory: '${storyDirectory}'.`);
  }

  const expectedStoryName = `${name}.stories.tsx`;
  const contents = fs.readdirSync(storyDirectory);
  const unexpected = contents.filter((entry) => entry !== expectedStoryName);
  if (unexpected.length > 0) {
    throw new Error(
      `Refusing to remove Storybook directory '${path.relative(storyRoot, storyDirectory)}' because it contains unexpected entries: ${unexpected.join(", ")}. Move or remove those entries explicitly first.`
    );
  }

  const storyFile = path.join(storyDirectory, expectedStoryName);
  const storyEntry = inspectSafePath(storyDirectory, storyFile, "Storybook story file");
  if (storyEntry.exists && !storyEntry.stat.isFile()) {
    throw new Error(`Storybook story is not a regular file: '${storyFile}'.`);
  }

  return { directory: storyDirectory, storyFile, exists: true, storyFileExists: storyEntry.exists };
}

export function parseRemoveArguments(args) {
  if (args.length < 2) {
    throw new Error("Usage: pnpm run remove component <component-name> [--dry-run] [--yes]");
  }

  const [category, rawName, ...options] = args;
  if (category !== "component") {
    throw new Error(
      "Only the 'component' category is managed by this command. Shadcn-aligned items in registry/ui are maintained separately."
    );
  }

  const allowedOptions = new Set(["--dry-run", "--yes"]);
  for (const option of options) {
    if (!allowedOptions.has(option)) {
      throw new Error(`Unknown option '${option}'. Supported options: --dry-run, --yes.`);
    }
  }
  if (new Set(options).size !== options.length) {
    throw new Error("Removal options must not be repeated.");
  }

  return {
    category,
    name: validateComponentName(rawName),
    dryRun: options.includes("--dry-run"),
    yes: options.includes("--yes")
  };
}

export function createRemovalPlan({ repoRoot = DEFAULT_REPOSITORY_ROOT, name }) {
  const kebabName = validateComponentName(name);
  const context = loadRegistryContext(repoRoot);

  const inComponents = context.manifest.items.filter(
    (item) => typeof item?.name === "string" && item.name.toLowerCase() === kebabName.toLowerCase()
  );
  const globalMatches = context.allItems.filter(
    (item) => typeof item?.name === "string" && item.name.toLowerCase() === kebabName.toLowerCase()
  );

  if (inComponents.length === 0) {
    if (globalMatches.length > 0) {
      throw new Error(
        `Registry item '${globalMatches[0].name}' exists outside registry/components. This command only removes matrix-ui custom components.`
      );
    }
    throw new Error(`matrix-ui custom component '${kebabName}' is not registered.`);
  }
  if (inComponents.length !== 1) {
    throw new Error(`Components registry contains ${inComponents.length} entries named '${kebabName}'. Resolve the duplicate before removal.`);
  }
  if (globalMatches.length !== 1) {
    throw new Error(`Registry contains ${globalMatches.length} entries named '${kebabName}'. Resolve global duplicate names before removal.`);
  }

  const item = inComponents[0];
  if (item.type !== COMPONENT_CATEGORY.registryType) {
    throw new Error(
      `Registry item '${kebabName}' has type '${item.type}', expected '${COMPONENT_CATEGORY.registryType}'.`
    );
  }
  if (!Array.isArray(item.files) || item.files.length === 0) {
    throw new Error(`Registry item '${kebabName}' does not declare any source files.`);
  }

  const sourceFiles = [];
  const seenSourcePaths = new Set();
  for (const file of item.files) {
    if (!file || typeof file.path !== "string") {
      throw new Error(`Registry item '${kebabName}' contains a file entry without a valid path.`);
    }
    const normalizedFilePath = file.path.replaceAll("\\", "/");
    if (
      normalizedFilePath !== `${kebabName}.tsx` &&
      !normalizedFilePath.startsWith(`${kebabName}/`) &&
      !normalizedFilePath.startsWith(`${kebabName}-`)
    ) {
      throw new Error(
        `Registry source '${normalizedFilePath}' is not namespaced to component '${kebabName}'. Expected '${kebabName}.tsx', '${kebabName}-*' or '${kebabName}/...'.`
      );
    }
    const absolutePath = resolveSafePath(
      context.registryDirectory,
      normalizedFilePath,
      `Registry source path for '${kebabName}'`
    );
    const normalized = path.normalize(absolutePath).toLowerCase();
    if (seenSourcePaths.has(normalized)) {
      throw new Error(`Registry item '${kebabName}' declares the same source path more than once.`);
    }
    seenSourcePaths.add(normalized);

    const entry = inspectSafePath(
      context.registryDirectory,
      absolutePath,
      `Registry source file for '${kebabName}'`
    );
    if (entry.exists && !entry.stat.isFile()) {
      throw new Error(`Registry source path is not a regular file: '${absolutePath}'.`);
    }
    sourceFiles.push(describeEntry(context.repoRoot, entry, "Registry source"));
  }

  // These roots must be ordinary directories within the repository. We do not create or remove them.
  const storyDirectoryRoot = ensureDirectoryWithin(
    context.repoRoot,
    COMPONENT_CATEGORY.storyDirectory,
    "Storybook components stories directory"
  );
  const consumerTestRoot = ensureDirectoryWithin(
    context.repoRoot,
    COMPONENT_CATEGORY.consumerTestDirectory,
    "Consumer fixture components test directory"
  );

  const story = inspectStoryDirectory(storyDirectoryRoot, kebabName);
  const consumerTestPath = path.join(consumerTestRoot, `${kebabName}.test.tsx`);
  const consumerTestEntry = inspectSafePath(
    consumerTestRoot,
    consumerTestPath,
    "Consumer fixture component test"
  );
  if (consumerTestEntry.exists && !consumerTestEntry.stat.isFile()) {
    throw new Error(`Consumer fixture test path is not a regular file: '${consumerTestPath}'.`);
  }

  const files = [
    ...sourceFiles,
    ...(story.storyFileExists ? [{
      label: "Storybook story",
      path: path.relative(context.repoRoot, story.storyFile).split(path.sep).join("/"),
      exists: true,
      kind: "file"
    }] : []),
    ...(consumerTestEntry.exists ? [{
      label: "Consumer fixture test",
      path: path.relative(context.repoRoot, consumerTestPath).split(path.sep).join("/"),
      exists: true,
      kind: "file"
    }] : [])
  ];

  if (story.exists) {
    files.push({
      label: "Storybook story directory",
      path: path.relative(context.repoRoot, story.directory).split(path.sep).join("/"),
      exists: true,
      kind: "directory"
    });
  }

  return {
    name: kebabName,
    category: "component",
    repoRoot: context.repoRoot,
    manifestPath: context.manifestPath,
    manifestContents: context.manifestContents,
    manifest: context.manifest,
    item,
    storyDirectory: story.directory,
    storyDirectoryExisted: story.exists,
    storyFile: story.storyFile,
    consumerTestPath,
    sourceFilePaths: sourceFiles.map((entry) => path.resolve(context.repoRoot, entry.path)),
    storyRoot: storyDirectoryRoot,
    consumerTestRoot,
    files,
    manifestRelativePath: path.relative(context.repoRoot, context.manifestPath).split(path.sep).join("/")
  };
}

function readFileBackups(plan) {
  const targets = [
    ...plan.sourceFilePaths.map((filePath) => ({
      baseDirectory: path.join(plan.repoRoot, COMPONENT_CATEGORY.registryDirectory),
      filePath
    })),
    { baseDirectory: plan.storyRoot, filePath: plan.storyFile },
    { baseDirectory: plan.consumerTestRoot, filePath: plan.consumerTestPath }
  ];
  const backups = new Map();

  for (const { baseDirectory, filePath } of targets) {
    const entry = inspectSafePath(baseDirectory, filePath, "Removal target");
    if (entry.exists) {
      if (!entry.stat.isFile()) {
        throw new Error(`Removal target is not a regular file: '${filePath}'.`);
      }
      backups.set(filePath, fs.readFileSync(filePath));
    }
  }
  return backups;
}

function restoreBackups(backups) {
  const errors = [];
  for (const [filePath, contents] of backups) {
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, contents, { flag: "wx" });
    } catch (error) {
      errors.push(`${filePath}: ${error.message}`);
    }
  }
  return errors;
}

function removeEmptyStoryDirectory(directory) {
  if (!fs.existsSync(directory)) return;
  fs.rmdirSync(directory);
}

function pruneEmptySourceDirectories(filePaths, registryDirectory) {
  const parents = new Set(filePaths.map((filePath) => path.dirname(filePath)));
  const removedDirectories = [];
  for (const initialDirectory of parents) {
    let currentDirectory = initialDirectory;
    while (currentDirectory !== registryDirectory && currentDirectory.startsWith(`${registryDirectory}${path.sep}`)) {
      try {
        fs.rmdirSync(currentDirectory);
        removedDirectories.push(currentDirectory);
      } catch (error) {
        if (error.code !== "ENOTEMPTY" && error.code !== "EEXIST" && error.code !== "ENOENT") {
          throw error;
        }
        break;
      }
      currentDirectory = path.dirname(currentDirectory);
    }
  }
  return removedDirectories;
}

export function removeRegistryComponent({
  repoRoot = DEFAULT_REPOSITORY_ROOT,
  name,
  dryRun = false,
  confirmed = false
}) {
  const plan = createRemovalPlan({ repoRoot, name });

  if (dryRun) {
    return { ...plan, dryRun: true, removed: false };
  }
  if (!confirmed) {
    throw new Error("Removal requires explicit confirmation. Use the interactive command or pass --yes after reviewing --dry-run.");
  }

  const currentManifest = fs.readFileSync(plan.manifestPath, "utf8");
  if (currentManifest !== plan.manifestContents) {
    throw new Error("Components registry manifest changed after the removal plan was created. No files were changed; rerun the command.");
  }

  const backups = readFileBackups(plan);
  const nextManifest = {
    ...plan.manifest,
    items: plan.manifest.items.filter((item) => item !== plan.item)
  };
  const nextManifestContents = `${JSON.stringify(nextManifest, null, 4)}\n`;

  const deleted = [];
  let removedSourceDirectories = [];
  let storyDirectoryRemoved = false;
  try {
    for (const [filePath, originalContents] of backups) {
      const currentContents = fs.readFileSync(filePath);
      if (!currentContents.equals(originalContents)) {
        throw new Error(`Removal target changed after inspection: '${path.relative(plan.repoRoot, filePath)}'. No further files were removed.`);
      }
      fs.unlinkSync(filePath);
      deleted.push(filePath);
    }

    if (plan.storyDirectoryExisted) {
      removeEmptyStoryDirectory(plan.storyDirectory);
      storyDirectoryRemoved = true;
    }
    removedSourceDirectories = pruneEmptySourceDirectories(
      plan.sourceFilePaths,
      path.join(plan.repoRoot, COMPONENT_CATEGORY.registryDirectory)
    );

    writeManifestAtomically(
      plan.manifestPath,
      plan.manifestContents,
      nextManifestContents
    );
  } catch (error) {
    const rollbackErrors = restoreBackups(new Map(
      [...backups].filter(([filePath]) => deleted.includes(filePath))
    ));
    try {
      if (storyDirectoryRemoved && plan.storyDirectoryExisted && !fs.existsSync(plan.storyDirectory)) {
        fs.mkdirSync(plan.storyDirectory);
      }
      for (const directory of [...removedSourceDirectories].reverse()) {
        if (!fs.existsSync(directory)) fs.mkdirSync(directory, { recursive: true });
      }
    } catch (rollbackError) {
      rollbackErrors.push(`Could not restore empty component directories: ${rollbackError.message}`);
    }
    if (rollbackErrors.length > 0) {
      throw new Error(
        `${error.message}\nRollback was incomplete:\n${rollbackErrors.map((entry) => `  - ${entry}`).join("\n")}`
      );
    }
    throw error;
  }

  return { ...plan, dryRun: false, removed: true };
}

async function confirmInTerminal(name) {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      "Refusing to delete files without an interactive terminal. Run --dry-run first, then repeat with --yes to confirm."
    );
  }

  const readline = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await readline.question(
      `\nRemove matrix-ui custom component '${name}' and its generated files? (y/N) `
    );
    return ["y", "yes"].includes(answer.trim().toLowerCase());
  } finally {
    readline.close();
  }
}

function printPlan(plan, dryRun) {
  console.log(`\n${dryRun ? "Dry run — no files will be changed" : "Removal plan"}:`);
  console.log(`  Component: ${plan.name}`);
  console.log(`  Category: ${plan.category}`);
  for (const file of plan.files) {
    const state = file.exists ? "remove" : "missing (skip)";
    console.log(`  ${state.padEnd(14)} ${file.path}`);
  }
  console.log(`  update         ${plan.manifestRelativePath}`);
}

async function runCli() {
  try {
    const options = parseRemoveArguments(process.argv.slice(2));
    const plan = createRemovalPlan({ name: options.name });
    printPlan(plan, options.dryRun);

    if (options.dryRun) {
      return;
    }

    const confirmed = options.yes || await confirmInTerminal(options.name);
    if (!confirmed) {
      console.log("\nRemoval cancelled. No files were changed.");
      return;
    }

    removeRegistryComponent({
      name: options.name,
      confirmed: true
    });
    console.log(`\nRemoved matrix-ui custom component '${options.name}' and its registered files.`);
    console.log("Run 'pnpm registry:build' to regenerate clean installable registry output.");
  } catch (error) {
    console.error(`\nMatrix UI component removal failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
