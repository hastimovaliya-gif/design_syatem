import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  COMPONENT_CATEGORY,
  DEFAULT_REPOSITORY_ROOT,
  ensureDirectoryWithin,
  inspectSafePath,
  loadRegistryContext,
  toPascalCase,
  validateComponentName,
  writeManifestAtomically
} from "./registry-item-config.mjs";

function createComponentSource(componentName, kebabName) {
  return `import * as React from "react";
import { cn } from "@/lib/utils";

export type ${componentName}Props = React.ComponentProps<"div">;

export function ${componentName}({ className, ...props }: ${componentName}Props) {
    return (
        <div
            {...props}
            data-slot="${kebabName}"
            className={cn(className)}
        />
    );
}
`;
}

function createStory(componentName, kebabName, title) {
  return `import type { Meta, StoryObj } from "@storybook/react";
import { ${componentName} } from "@/components/${kebabName}";

const meta = {
    title: "Components/${title}",
    component: ${componentName},
    tags: ["autodocs"]
} satisfies Meta<typeof ${componentName}>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        children: "${title} content"
    }
};
`;
}

function createConsumerTest(componentName, title, kebabName) {
  return `import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { ${componentName} } from "@/components/${kebabName}";

afterEach(() => cleanup());

describe("CLI-installed Matrix UI ${title}", () => {
    it("renders the installed component", () => {
        render(<${componentName}>${title} content</${componentName}>);

        expect(screen.getByText("${title} content")).toBeTruthy();
    });
});
`;
}

function createRegistryItem(kebabName, title) {
  return {
    name: kebabName,
    type: COMPONENT_CATEGORY.registryType,
    title,
    description: `Matrix UI ${title} custom component scaffold.`,
    registryDependencies: ["@matrix-ui/utils"],
    files: [
      {
        path: `${kebabName}.tsx`,
        type: COMPONENT_CATEGORY.registryType,
        target: `${COMPONENT_CATEGORY.registryTarget}/${kebabName}.tsx`
      }
    ],
    meta: {
      matrix: {
        owner: "matrix-ui",
        ownership: "matrix-source",
        lifecycle: "draft"
      }
    }
  };
}

function writeNewFile(filePath, contents, label) {
  try {
    fs.writeFileSync(filePath, contents, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    throw new Error(`Could not create ${label} '${filePath}': ${error.message}`);
  }
}

export function parseAddArguments(args) {
  if (args.length !== 2) {
    throw new Error("Usage: pnpm run add component <component-name>");
  }

  const [category, rawName] = args;
  if (category !== "component") {
    throw new Error(
      "Only the 'component' category is managed by this command. Shadcn-aligned items in registry/ui are maintained separately."
    );
  }

  return { category, name: validateComponentName(rawName) };
}

export function addRegistryComponent({
  repoRoot = DEFAULT_REPOSITORY_ROOT,
  name
}) {
  const kebabName = validateComponentName(name);
  const componentName = toPascalCase(kebabName);
  const title = componentName.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const context = loadRegistryContext(repoRoot);

  const duplicate = context.allItems.find(
    (item) => typeof item?.name === "string" && item.name.toLowerCase() === kebabName.toLowerCase()
  );
  if (duplicate) {
    throw new Error(
      `Registry item '${duplicate.name}' already exists. Registry item names must be globally unique.`
    );
  }

  const storyRoot = ensureDirectoryWithin(
    context.repoRoot,
    COMPONENT_CATEGORY.storyDirectory,
    "Storybook components stories directory"
  );
  const testRoot = ensureDirectoryWithin(
    context.repoRoot,
    COMPONENT_CATEGORY.consumerTestDirectory,
    "Consumer fixture components test directory"
  );

  const sourcePath = path.join(context.registryDirectory, `${kebabName}.tsx`);
  const storyComponentDirectory = path.join(storyRoot, kebabName);
  const storyPath = path.join(storyComponentDirectory, `${kebabName}.stories.tsx`);
  const consumerTestPath = path.join(testRoot, `${kebabName}.test.tsx`);

  for (const [base, target, label] of [
    [context.registryDirectory, sourcePath, "Component source"],
    [storyRoot, storyComponentDirectory, "Storybook story directory"],
    [testRoot, consumerTestPath, "Consumer fixture component test"]
  ]) {
    if (inspectSafePath(base, target, label).exists) {
      throw new Error(`${label} already exists: '${path.relative(context.repoRoot, target)}'. No files were changed.`);
    }
  }

  const nextManifest = {
    ...context.manifest,
    items: [
      ...context.manifest.items,
      createRegistryItem(kebabName, title)
    ].sort((left, right) => String(left.name).localeCompare(String(right.name), "en"))
  };
  const nextManifestContents = `${JSON.stringify(nextManifest, null, 4)}\n`;

  const createdFiles = [];
  let storyDirectoryCreated = false;
  try {
    writeNewFile(sourcePath, createComponentSource(componentName, kebabName), "component source");
    createdFiles.push(sourcePath);

    fs.mkdirSync(storyComponentDirectory);
    storyDirectoryCreated = true;
    const storyRootEntry = fs.lstatSync(storyComponentDirectory);
    if (storyRootEntry.isSymbolicLink() || !storyRootEntry.isDirectory()) {
      throw new Error("Storybook story directory is not a regular directory.");
    }

    writeNewFile(storyPath, createStory(componentName, kebabName, title), "Storybook story");
    createdFiles.push(storyPath);

    writeNewFile(
      consumerTestPath,
      createConsumerTest(componentName, title, kebabName),
      "consumer fixture component test"
    );
    createdFiles.push(consumerTestPath);

    // Re-read immediately before the manifest replacement to avoid clobbering concurrent edits.
    writeManifestAtomically(
      context.manifestPath,
      context.manifestContents,
      nextManifestContents
    );
  } catch (error) {
    for (const createdPath of createdFiles.reverse()) {
      try {
        fs.rmSync(createdPath, { force: true });
      } catch {
        // Preserve the original error; cleanup is best-effort.
      }
    }
    if (storyDirectoryCreated) {
      try {
        fs.rmdirSync(storyComponentDirectory);
      } catch {
        // Preserve the original error; cleanup is best-effort.
      }
    }
    throw error;
  }

  return {
    name: kebabName,
    componentName,
    category: "component",
    files: [
      path.relative(context.repoRoot, sourcePath),
      path.relative(context.repoRoot, storyPath),
      path.relative(context.repoRoot, consumerTestPath),
      path.relative(context.repoRoot, context.manifestPath)
    ]
  };
}

function runCli() {
  try {
    const { name } = parseAddArguments(process.argv.slice(2));
    const result = addRegistryComponent({ name });

    console.log(`\nCreated Matrix UI custom component '${result.name}':`);
    for (const file of result.files) {
      console.log(`  + ${file.split(path.sep).join("/")}`);
    }
    console.log("\nNext steps:");
    console.log("  1. Implement and review the canonical component source and Storybook story.");
    console.log("  2. Run registry checks and build: pnpm --filter @matrix-ui/registry check; pnpm registry:build");
    console.log("  3. Install into the consumer fixture using the local registry:");
    console.log(`     pnpm exec shadcn add @matrix-ui/${result.name}`);
    console.log("  4. Validate the consumer fixture: pnpm --filter @matrix-ui/consumer-fixture test:installed");
  } catch (error) {
    console.error(`\nMatrix UI component add failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
