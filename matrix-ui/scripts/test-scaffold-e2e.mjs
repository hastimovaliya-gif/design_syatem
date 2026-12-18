import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(SCRIPT_DIRECTORY, "../..");
const MATRIX_UI_DIRECTORY = path.join(REPOSITORY_ROOT, "matrix-ui");
const FIXTURE_DIRECTORY = path.join(REPOSITORY_ROOT, "tests/consumer-fixture");
const REGISTRY_OUTPUT_DIRECTORY = path.join(MATRIX_UI_DIRECTORY, "dist/r");
const REGISTRY_SERVER_SCRIPT = path.join(MATRIX_UI_DIRECTORY, "scripts/serve-registry.mjs");
const COMPONENTS_MANIFEST_PATH = path.join(MATRIX_UI_DIRECTORY, "registry/components/registry.json");
const ROOT_LOCKFILE_PATH = path.join(REPOSITORY_ROOT, "pnpm-lock.yaml");
const STARTUP_TIMEOUT_MS = 15_000;
const STARTUP_POLL_INTERVAL_MS = 200;

const FIXTURE_FILES_TO_PROTECT = Object.freeze([
  path.join(FIXTURE_DIRECTORY, "components.json"),
  path.join(FIXTURE_DIRECTORY, "package.json"),
  path.join(FIXTURE_DIRECTORY, "src/lib/utils.ts"),
  path.join(FIXTURE_DIRECTORY, "src/index.css"),
  ROOT_LOCKFILE_PATH
]);

let activeCommand = null;
let activeRegistryServer = null;
let abortRequested = false;

export function createProbeName({ pid = process.pid, timestamp = Date.now() } = {}) {
  const safePid = String(pid).replace(/[^a-z0-9]/gi, "").toLowerCase();
  const safeTimestamp = Number(timestamp).toString(36);
  return `matrix-ui-e2e-${safePid}-${safeTimestamp}`;
}

export function resolveLocalRegistryEndpoint(componentsConfig) {
  const template = componentsConfig?.registries?.["@matrix-ui"];
  if (typeof template !== "string" || !template.includes("{name}")) {
    throw new Error(
      "Consumer fixture components.json must map @matrix-ui to a local URL containing the {name} placeholder."
    );
  }

  if (template.indexOf("{name}") !== template.lastIndexOf("{name}")) {
    throw new Error("The @matrix-ui registry URL must contain exactly one {name} placeholder.");
  }

  let markerUrl;
  try {
    markerUrl = new URL(template.replace("{name}", "matrix-ui-registry-probe"));
  } catch (error) {
    throw new Error(`The @matrix-ui registry URL is invalid: ${error.message}`);
  }

  if (markerUrl.protocol !== "http:" || markerUrl.hostname !== "127.0.0.1") {
    throw new Error(
      "The registry add E2E runner only supports the consumer fixture's local http://127.0.0.1 registry server."
    );
  }

  const markerSuffix = "matrix-ui-registry-probe.json";
  if (!markerUrl.pathname.endsWith(`/r/${markerSuffix}`)) {
    throw new Error(
      "The @matrix-ui registry URL must use the local fixture path /r/{name}.json."
    );
  }

  const registryIndexUrl = new URL(markerUrl);
  registryIndexUrl.pathname = `${markerUrl.pathname.slice(0, -markerSuffix.length)}registry.json`;
  registryIndexUrl.search = "";
  registryIndexUrl.hash = "";

  const port = Number(markerUrl.port || 80);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`The @matrix-ui registry URL has an invalid port: '${markerUrl.port}'.`);
  }

  return {
    template,
    host: markerUrl.hostname,
    port,
    registryIndexUrl: registryIndexUrl.toString()
  };
}

function pathExists(filePath) {
  try {
    fs.lstatSync(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function assertPathIsAbsent(filePath, label) {
  if (pathExists(filePath)) {
    throw new Error(
      `${label} already exists at '${path.relative(REPOSITORY_ROOT, filePath)}'. ` +
      "The E2E runner will not overwrite existing files."
    );
  }
}

function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    throw new Error(`${label} could not be read as valid JSON: ${error.message}`);
  }
}

function readBuffer(filePath, label) {
  try {
    return fs.readFileSync(filePath);
  } catch (error) {
    throw new Error(`${label} could not be read at '${filePath}': ${error.message}`);
  }
}

function buffersEqual(left, right) {
  return Buffer.isBuffer(left) && Buffer.isBuffer(right) && left.equals(right);
}

function snapshotFiles(filePaths) {
  return new Map(filePaths.map((filePath) => [filePath, readBuffer(filePath, "Protected fixture file")]));
}

function captureCurrentFiles(filePaths) {
  return new Map(filePaths.map((filePath) => [
    filePath,
    pathExists(filePath) ? fs.readFileSync(filePath) : null
  ]));
}

function assertFilesUnchanged(before, after, label) {
  const changedPaths = [];
  for (const [filePath, original] of before) {
    if (!buffersEqual(original, after.get(filePath))) {
      changedPaths.push(path.relative(REPOSITORY_ROOT, filePath));
    }
  }

  if (changedPaths.length > 0) {
    throw new Error(
      `${label} unexpectedly modified protected files:\n${changedPaths.map((filePath) => `  - ${filePath}`).join("\n")}`
    );
  }
}

function assertExpectedConsumerDependency(originalBuffer, currentBuffer) {
  const original = JSON.parse(originalBuffer.toString("utf8"));
  const current = JSON.parse(currentBuffer.toString("utf8"));

  const originalCn = original.dependencies?.cn;
  const currentCn = current.dependencies?.cn;

  if (originalCn !== undefined) {
    if (currentCn !== originalCn) {
      throw new Error(
        `Registry CLI changed the existing cn dependency ` +
        `from '${originalCn}' to '${currentCn ?? "missing"}'.`
      );
    }
  } else {
    if (currentCn !== "0.5.2") {
      throw new Error(
        `Expected shadcn CLI to add cn@0.5.2, ` +
        `received '${currentCn ?? "missing"}'.`
      );
    }
  }

  const normalizedCurrent = structuredClone(current);

  if (originalCn === undefined) {
    delete normalizedCurrent.dependencies.cn;
  }

  if (JSON.stringify(original) !== JSON.stringify(normalizedCurrent)) {
    throw new Error(
      "Registry CLI made unexpected consumer package.json changes."
    );
  }
}
async function assertPortAvailable(port) {
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(port, "127.0.0.1", resolve);
  }).catch((error) => {
    if (error.code === "EADDRINUSE") {
      throw new Error(
        `Local registry port ${port} is already in use. Stop the other server; the E2E runner will not terminate an unknown process.`
      );
    }
    throw error;
  });
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
}

export function resolvePnpmInvocation(args, {
  npmExecPath = process.env.npm_execpath,
  platform = process.platform,
  nodePath = process.execPath,
  fileExists = fs.existsSync
} = {}) {
  const isWindows = platform === "win32";
  if (typeof npmExecPath === "string" && npmExecPath.trim() && fileExists(npmExecPath)) {
    const extension = path.extname(npmExecPath).toLowerCase();

    // pnpm installed on Windows may expose a native pnpm.exe. Spawn that binary
    // directly; Node cannot load an .exe as a JavaScript CLI module.
    if (extension === ".exe") {
      return { command: npmExecPath, args, shell: false };
    }

    // Windows command shims are interpreted by cmd.exe, not Node.
    if (isWindows && [".cmd", ".bat"].includes(extension)) {
      return { command: npmExecPath, args, shell: true };
    }

    // JavaScript entry points (for example pnpm.cjs) must run through Node.
    if ([".js", ".cjs", ".mjs"].includes(extension)) {
      return { command: nodePath, args: [npmExecPath, ...args], shell: false };
    }

    // Anything else is an executable: newer pnpm releases ship a native binary
    // with no extension on Linux/macOS (the "ELF" that Node cannot parse as
    // JavaScript). Spawn it directly.
    return { command: npmExecPath, args, shell: false };
  }

  return {
    command: isWindows ? "pnpm.cmd" : "pnpm",
    args,
    shell: isWindows
  };
}

function formatCommand(args) {
  return `pnpm ${args.join(" ")}`;
}

function runPnpm(args, { cwd = REPOSITORY_ROOT, label = formatCommand(args), allowDuringAbort = false } = {}) {
  if (abortRequested && !allowDuringAbort) {
    return Promise.reject(new Error("Registry add E2E run was interrupted."));
  }

  const invocation = resolvePnpmInvocation(args);
  console.log(`\n[Matrix UI E2E] ${label}`);

  return new Promise((resolve, reject) => {
    const child = spawn(invocation.command, invocation.args, {
      cwd,
      env: { ...process.env, CI: "1" },
      stdio: "inherit",
      windowsHide: true,
      shell: invocation.shell
    });

    activeCommand = child;
    child.once("error", (error) => {
      if (activeCommand === child) activeCommand = null;
      reject(new Error(`Could not start ${formatCommand(args)}: ${error.message}`));
    });
    child.once("close", (code, signal) => {
      if (activeCommand === child) activeCommand = null;
      if (code === 0 && (!abortRequested || allowDuringAbort)) {
        resolve();
        return;
      }

      const reason = signal ? `signal ${signal}` : `exit code ${code}`;
      reject(new Error(`${formatCommand(args)} failed with ${reason}.`));
    });
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function waitForRegistry(server, registryIndexUrl) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  let lastError = "The endpoint did not return a successful response.";

  while (Date.now() < deadline && !abortRequested) {
    if (server.exitCode !== null || server.signalCode !== null) {
      throw new Error(`Local registry server exited before becoming ready. ${server.output}`);
    }

    try {
      const response = await fetch(registryIndexUrl, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) {
        const payload = await response.json();
        if (!payload || !Array.isArray(payload.items)) {
          throw new Error("The local registry index response does not contain an items array.");
        }
        return payload;
      }
      lastError = `HTTP ${response.status} ${response.statusText}`;
    } catch (error) {
      lastError = error.message;
    }

    await delay(STARTUP_POLL_INTERVAL_MS);
  }

  throw new Error(
    `Local registry server did not become ready at ${registryIndexUrl} within ${STARTUP_TIMEOUT_MS}ms. ` +
    `${lastError} ${server.output}`
  );
}

async function startRegistryServer(registryEndpoint) {
  await assertPortAvailable(registryEndpoint.port);

  console.log(`\n[Matrix UI E2E] Starting local registry server on 127.0.0.1:${registryEndpoint.port}`);
  const child = spawn(
    process.execPath,
    [REGISTRY_SERVER_SCRIPT, path.join(MATRIX_UI_DIRECTORY, "dist"), String(registryEndpoint.port)],
    {
      cwd: REPOSITORY_ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true
    }
  );
  child.output = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    child.output = `${child.output}${chunk}`.slice(-4_000);
    process.stdout.write(chunk);
  });
  child.stderr.on("data", (chunk) => {
    child.output = `${child.output}${chunk}`.slice(-4_000);
    process.stderr.write(chunk);
  });
  activeRegistryServer = child;

  child.once("error", (error) => {
    child.output = `${child.output}\n${error.message}`;
  });

  try {
    await waitForRegistry(child, registryEndpoint.registryIndexUrl);
    return child;
  } catch (error) {
    await stopRegistryServer(child);
    throw error;
  }
}

async function stopRegistryServer(server) {
  if (!server) return;
  if (activeRegistryServer === server) activeRegistryServer = null;
  if (server.exitCode !== null || server.signalCode !== null) return;

  await new Promise((resolve) => {
    const timeout = setTimeout(() => {
      server.kill();
      resolve();
    }, 5_000);
    server.once("close", () => {
      clearTimeout(timeout);
      resolve();
    });
    server.kill();
  });
}

function buildTemporaryPaths(name) {
  return {
    componentPath: path.join(MATRIX_UI_DIRECTORY, `registry/components/${name}.tsx`),
    storyDirectory: path.join(REPOSITORY_ROOT, `storybook/stories/components/${name}`),
    consumerTestPath: path.join(FIXTURE_DIRECTORY, `tests/components/${name}.test.tsx`),
    installedComponentPath: path.join(FIXTURE_DIRECTORY, `src/components/${name}.tsx`),
    registryItemPath: path.join(REGISTRY_OUTPUT_DIRECTORY, `${name}.json`)
  };
}

function assertTemporaryPathsAreAbsent(paths) {
  assertPathIsAbsent(paths.componentPath, "Canonical component source");
  assertPathIsAbsent(paths.storyDirectory, "Storybook story directory");
  assertPathIsAbsent(paths.consumerTestPath, "Generated consumer test");
  assertPathIsAbsent(paths.installedComponentPath, "Consumer installed component source");
  assertPathIsAbsent(paths.registryItemPath, "Generated registry item artifact");
}

function verifyRegistryArtifacts(name, paths) {
  if (!fs.existsSync(paths.registryItemPath)) {
    throw new Error(`Registry build did not generate '${path.basename(paths.registryItemPath)}'.`);
  }

  const item = readJson(paths.registryItemPath, "Generated registry item");
  if (item.name !== name || item.type !== "registry:component") {
    throw new Error(`Generated registry item '${name}' has unexpected name or type metadata.`);
  }

  const registryIndexPath = path.join(REGISTRY_OUTPUT_DIRECTORY, "registry.json");
  const registryIndex = readJson(registryIndexPath, "Generated registry index");
  if (!registryIndex.items.some((entry) => entry.name === name)) {
    throw new Error(`Generated registry index does not include '${name}'.`);
  }
}

function verifyInstalledSource(paths) {
  const canonicalSourcePath = paths.componentPath;
  const installedSourcePath = paths.installedComponentPath;

  if (!fs.existsSync(installedSourcePath)) {
    throw new Error("The registry CLI did not create the expected consumer component source file.");
  }

  const canonicalSource = fs.readFileSync(canonicalSourcePath, "utf8");
  const installedSource = fs.readFileSync(installedSourcePath, "utf8");

  if (canonicalSource !== installedSource) {
    throw new Error(
      "The consumer-installed source differs from canonical Matrix UI source. Inspect registry target or CLI transformation behavior."
    );
  }
}

function restoreFileIfUnchanged(filePath, original, observedAfterInstall, label, cleanupErrors) {
  if (observedAfterInstall === undefined || buffersEqual(original, observedAfterInstall)) return;

  try {
    const current = pathExists(filePath) ? fs.readFileSync(filePath) : null;
    if (observedAfterInstall === null ? current !== null : !buffersEqual(current, observedAfterInstall)) {
      cleanupErrors.push(
        `${label} changed again after CLI installation; preserved the current file instead of overwriting it: ${path.relative(REPOSITORY_ROOT, filePath)}`
      );
      return;
    }
    fs.writeFileSync(filePath, original);
    console.warn(`[Matrix UI E2E] Restored unexpected CLI modification: ${path.relative(REPOSITORY_ROOT, filePath)}`);
  } catch (error) {
    cleanupErrors.push(`Could not restore ${label}: ${error.message}`);
  }
}


function isExpectedProbeManifestState(originalContents, currentContents, name) {
  try {
    const original = JSON.parse(originalContents.toString("utf8"));
    const current = JSON.parse(currentContents.toString("utf8"));
    if (!Array.isArray(original.items) || !Array.isArray(current.items)) return false;

    const probeItems = current.items.filter((item) => item?.name === name);
    if (probeItems.length !== 1 || current.items.length !== original.items.length + 1) return false;

    const probeItem = probeItems[0];
    const expectedFile = probeItem.files?.find((file) =>
      file?.path === `${name}.tsx` &&
      file?.type === "registry:component" &&
      file?.target === `@components/${name}.tsx`
    );
    const matrixMetadata = probeItem.meta?.matrix;
    if (
      probeItem.type !== "registry:component" ||
      !expectedFile ||
      matrixMetadata?.owner !== "matrix-ui" ||
      matrixMetadata?.ownership !== "matrix-source" ||
      matrixMetadata?.lifecycle !== "draft"
    ) {
      return false;
    }

    const originalWithoutItems = { ...original };
    const currentWithoutItems = { ...current };
    delete originalWithoutItems.items;
    delete currentWithoutItems.items;
    if (JSON.stringify(originalWithoutItems) !== JSON.stringify(currentWithoutItems)) return false;

    const sortByName = (items) => [...items].sort((left, right) =>
      String(left?.name).localeCompare(String(right?.name), "en")
    );
    const existingCurrentItems = current.items.filter((item) => item?.name !== name);
    return JSON.stringify(sortByName(original.items)) === JSON.stringify(sortByName(existingCurrentItems));
  } catch {
    return false;
  }
}

function restoreManifestAndRemoveTemporaryFiles({
  originalManifest,
  manifestAfterAdd,
  paths,
  name,
  addAttempted,
  cleanupErrors
}) {
  if (!addAttempted) return false;

  let currentManifest;
  try {
    currentManifest = fs.readFileSync(COMPONENTS_MANIFEST_PATH);
  } catch (error) {
    cleanupErrors.push(`Could not inspect the components registry manifest during cleanup: ${error.message}`);
    return false;
  }

  const manifestIsOwnedByThisRun =
    (manifestAfterAdd && buffersEqual(currentManifest, manifestAfterAdd)) ||
    buffersEqual(currentManifest, originalManifest) ||
    isExpectedProbeManifestState(originalManifest, currentManifest, name);

  if (!manifestIsOwnedByThisRun) {
    cleanupErrors.push(
      "The components registry manifest changed beyond the disposable probe. Temporary component files were preserved to avoid breaking a concurrent manifest edit. Review and remove the generated probe manually."
    );
    return false;
  }

  try {
    fs.writeFileSync(COMPONENTS_MANIFEST_PATH, originalManifest);
  } catch (error) {
    cleanupErrors.push(`Could not restore the original components registry manifest: ${error.message}`);
    return false;
  }

  const temporaryPaths = [
    [paths.componentPath, false],
    [paths.storyDirectory, true],
    [paths.consumerTestPath, false],
    [paths.installedComponentPath, false]
  ];
  for (const [temporaryPath, recursive] of temporaryPaths) {
    try {
      fs.rmSync(temporaryPath, { recursive, force: true });
    } catch (error) {
      cleanupErrors.push(
        `Could not remove temporary path '${path.relative(REPOSITORY_ROOT, temporaryPath)}': ${error.message}`
      );
    }
  }
  return true;
}

async function cleanupRegistryOutput(name, paths, cleanupErrors) {
  try {
    await runPnpm(["registry:build"], {
      label: "Rebuild clean registry after removing the probe",
      allowDuringAbort: true
    });
    if (fs.existsSync(paths.registryItemPath)) {
      fs.rmSync(paths.registryItemPath, { force: true });
    }

    const registryIndexPath = path.join(REGISTRY_OUTPUT_DIRECTORY, "registry.json");
    const registryIndex = readJson(registryIndexPath, "Clean generated registry index");
    if (registryIndex.items.some((entry) => entry.name === name)) {
      throw new Error(`Clean registry index still contains temporary item '${name}'.`);
    }
  } catch (error) {
    cleanupErrors.push(`Could not regenerate clean registry output: ${error.message}`);
  }
}

function installSignalHandlers() {
  const handleSignal = (signal) => {
    if (abortRequested) return;
    abortRequested = true;
    console.error(`\n[Matrix UI E2E] Received ${signal}; stopping child processes and starting cleanup.`);
    activeCommand?.kill();
    activeRegistryServer?.kill();
  };

  process.on("SIGINT", handleSignal);
  process.on("SIGTERM", handleSignal);
  return () => {
    process.off("SIGINT", handleSignal);
    process.off("SIGTERM", handleSignal);
  };
}

export async function runRegistryAddE2E() {
  const name = createProbeName();
  const paths = buildTemporaryPaths(name);
  const componentsConfig = readJson(path.join(FIXTURE_DIRECTORY, "components.json"), "Consumer fixture components.json");
  const registryEndpoint = resolveLocalRegistryEndpoint(componentsConfig);
  const protectedFilesBefore = snapshotFiles(FIXTURE_FILES_TO_PROTECT);
  const originalManifest = readBuffer(COMPONENTS_MANIFEST_PATH, "components category manifest");
  const cleanupErrors = [];
  let manifestAfterAdd = null;
  let protectedFilesAfterInstall = null;
  let addAttempted = false;
  let cleanupCanProceed = false;
  let registryServer = null;
  let removeSignalHandlers = () => { };
  let primaryError = null;

  try {
    const rootPackage = readJson(path.join(REPOSITORY_ROOT, "package.json"), "Root package.json");
    if (typeof rootPackage.scripts?.add !== "string") {
      throw new Error("Root package.json must define the pnpm add script before running registry add E2E.");
    }

    const fixturePackage = readJson(path.join(FIXTURE_DIRECTORY, "package.json"), "Consumer fixture package.json");
    for (const scriptName of ["typecheck", "test:installed", "build"]) {
      if (typeof fixturePackage.scripts?.[scriptName] !== "string") {
        throw new Error(`Consumer fixture package.json is missing the '${scriptName}' script.`);
      }
    }

    assertTemporaryPathsAreAbsent(paths);
    await assertPortAvailable(registryEndpoint.port);
    removeSignalHandlers = installSignalHandlers();

    console.log(`\n[Matrix UI E2E] Starting isolated registry add verification for '${name}'.`);
    addAttempted = true;
    cleanupCanProceed = true;
    await runPnpm(["run", "add", "component", name], { label: `Add disposable matrix-ui custom component '${name}'` });
    manifestAfterAdd = readBuffer(COMPONENTS_MANIFEST_PATH, "Components category manifest after add");

    const addedManifest = readJson(COMPONENTS_MANIFEST_PATH, "Components category manifest after add");
    if (!addedManifest.items.some((item) => item.name === name) ||
      !pathExists(paths.componentPath) ||
      !pathExists(path.join(paths.storyDirectory, `${name}.stories.tsx`)) ||
      !pathExists(paths.consumerTestPath)) {
      throw new Error("The add command returned successfully but one or more expected generated files are missing.");
    }

    await runPnpm(["--filter", "@matrix-ui/registry", "check"], {
      label: "Run Matrix UI lint, typecheck, tests and official/custom registry validation"
    });
    await runPnpm(["registry:build"], { label: "Build the generated registry item" });
    verifyRegistryArtifacts(name, paths);

    const registryIndex = readJson(path.join(REGISTRY_OUTPUT_DIRECTORY, "registry.json"), "Generated registry index");
    if (!registryIndex.items.some((entry) => entry.name === name)) {
      throw new Error(`Generated registry index does not list '${name}'.`);
    }

    registryServer = await startRegistryServer(registryEndpoint);
    const itemUrl = registryEndpoint.template.replace("{name}", name);
    const itemResponse = await fetch(itemUrl, { signal: AbortSignal.timeout(3_000) });
    if (!itemResponse.ok) {
      throw new Error(`Local registry item endpoint returned HTTP ${itemResponse.status}: ${itemUrl}`);
    }
    const servedItem = await itemResponse.json();
    if (servedItem.name !== name) {
      throw new Error(`Local registry server returned '${servedItem.name}' instead of '${name}'.`);
    }

    try {
      await runPnpm(
        ["exec", "shadcn", "add", "--yes", `@matrix-ui/${name}`],
        {
          cwd: FIXTURE_DIRECTORY,
          label: `Install generated component '${name}' into consumer fixture`
        }
      );
    } finally {
      protectedFilesAfterInstall = captureCurrentFiles(FIXTURE_FILES_TO_PROTECT);
    }

    const packageJsonPath = path.join(FIXTURE_DIRECTORY, "package.json");

    assertExpectedConsumerDependency(
      protectedFilesBefore.get(packageJsonPath),
      protectedFilesAfterInstall.get(packageJsonPath)
    );

    const filesAllowedToChange = new Set([
      packageJsonPath,
      ROOT_LOCKFILE_PATH
    ]);

    const unchangedFilesBefore = new Map(
      [...protectedFilesBefore].filter(([filePath]) => !filesAllowedToChange.has(filePath))
    );

    const unchangedFilesAfter = new Map(
      [...protectedFilesAfterInstall].filter(([filePath]) => !filesAllowedToChange.has(filePath))
    );

    assertFilesUnchanged(
      unchangedFilesBefore,
      unchangedFilesAfter,
      "Registry CLI installation"
    );

    verifyInstalledSource(paths);

    await runPnpm(["--filter", "@matrix-ui/storybook", "exec", "vitest", "run", "--project=storybook"], {
      label: "Run Storybook browser tests, including the generated story"
    });
    await runPnpm(["--filter", "@matrix-ui/storybook", "build-storybook"], {
      label: "Build Storybook with the generated story"
    });

    await runPnpm(["--filter", "@matrix-ui/consumer-fixture", "typecheck"], {
      label: "Typecheck the CLI-installed consumer component"
    });
    await runPnpm(["--filter", "@matrix-ui/consumer-fixture", "test:installed"], {
      label: "Run consumer browser tests, including the generated component"
    });
    await runPnpm(["--filter", "@matrix-ui/consumer-fixture", "build"], {
      label: "Build the consumer fixture with the installed component"
    });
  } catch (error) {
    primaryError = error;
  } finally {
    await stopRegistryServer(registryServer);
    if (activeRegistryServer) await stopRegistryServer(activeRegistryServer);

    if (addAttempted && cleanupCanProceed) {
      const cleanupSucceeded = restoreManifestAndRemoveTemporaryFiles({
        originalManifest,
        manifestAfterAdd,
        name,
        paths,
        addAttempted,
        cleanupErrors
      });

      if (protectedFilesAfterInstall) {
        for (const [filePath, original] of protectedFilesBefore) {
          restoreFileIfUnchanged(
            filePath,
            original,
            protectedFilesAfterInstall.get(filePath),
            "consumer fixture file",
            cleanupErrors
          );
        }
      }

      if (cleanupSucceeded) {
        await cleanupRegistryOutput(name, paths, cleanupErrors);

        try {
          const restoredManifest = readBuffer(COMPONENTS_MANIFEST_PATH, "Restored components category manifest");
          if (!buffersEqual(restoredManifest, originalManifest)) {
            cleanupErrors.push("The components category manifest does not match its original bytes after cleanup.");
          }
          assertTemporaryPathsAreAbsent(paths);
          const protectedFilesAfterCleanup = captureCurrentFiles(FIXTURE_FILES_TO_PROTECT);
          assertFilesUnchanged(protectedFilesBefore, protectedFilesAfterCleanup, "E2E cleanup");
        } catch (error) {
          cleanupErrors.push(`Final cleanup verification failed: ${error.message}`);
        }
      }
    }

    removeSignalHandlers();
  }

  if (primaryError) {
    console.error(`\n[Matrix UI E2E] FAILED: ${primaryError.message}`);
  }
  if (cleanupErrors.length > 0) {
    console.error("\n[Matrix UI E2E] Cleanup warnings/errors:");
    for (const error of cleanupErrors) console.error(`  - ${error}`);
  }

  if (primaryError || cleanupErrors.length > 0) {
    throw new Error("Matrix UI registry add E2E verification did not complete cleanly.");
  }

  console.log(`\n[Matrix UI E2E] PASSED: '${name}' was added, validated, built, CLI-installed, tested and removed.`);
  console.log("[Matrix UI E2E] The original components manifest and protected consumer files were restored; clean registry output was rebuilt.");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runRegistryAddE2E().catch((error) => {
    console.error(`\n${error.message}\n`);
    process.exitCode = 1;
  });
}