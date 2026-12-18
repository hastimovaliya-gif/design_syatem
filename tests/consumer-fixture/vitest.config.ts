import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig, mergeConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";

import viteConfig from "./vite.config.ts";

const fixtureDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(fixtureDir, "../..");
const storybookDir = path.resolve(repoRoot, "storybook");


export default mergeConfig(
    viteConfig,
    defineConfig({
        resolve: {
            dedupe: ["react", "react-dom"]
        },

        server: {
            fs: {
                allow: [fixtureDir, storybookDir]
            }
        },

        test: {
            include: [
                "tests/**/*.test.ts",
                "tests/**/*.test.tsx"
            ],
            setupFiles: ["tests/installed-stories/setup.ts"],
            browser: {
                enabled: true,
                provider: playwright(),
                headless: true,
                viewport: { width: 1280, height: 800 },
                instances: [
                    {
                        browser: "chromium"
                    }
                ]
            }
        }
    })
);
