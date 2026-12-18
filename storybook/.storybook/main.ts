
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import type { StorybookConfig } from "@storybook/react-vite";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

const config: StorybookConfig = {
  stories: [
    "../stories/**/*.mdx",
    "../stories/**/*.stories.@(ts|tsx)"
  ],

  addons: [
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
    "@storybook/addon-vitest"
  ],

  staticDirs: [
    {
      from: path.join(repoRoot, "tests/consumer-fixture/src/assets"),
      to: "/media"
    }
  ],

  framework: {
    name: "@storybook/react-vite",
    options: {}
  },

  async viteFinal(config) {
    return mergeConfig(config, {
      resolve: {
        alias: [
          {
            find: "@/components/ui",
            replacement: path.join(
              repoRoot,
              "matrix-ui/registry/ui"
            )
          },
          {
            find: "@/ui",
            replacement: path.join(
              repoRoot,
              "matrix-ui/registry/ui"
            )
          },
          {
            find: "@/components",
            replacement: path.join(
              repoRoot,
              "matrix-ui/registry/components"
            )
          },
          {
            find: "@/lib",
            replacement: path.join(
              repoRoot,
              "matrix-ui/registry/lib"
            )
          },
          {
            find: "@/hooks",
            replacement: path.join(
              repoRoot,
              "matrix-ui/registry/hooks"
            )
          }
        ]
      }
    });
  }
};

export default config;
