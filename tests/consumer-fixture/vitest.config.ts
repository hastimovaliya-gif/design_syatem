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

        // Pre-bundle every third-party module the tests import. On a cold cache
        // (e.g. a fresh CI runner) Vite otherwise discovers dependencies while
        // tests are already running, re-optimizes, and reloads the browser mid-run.
        // That breaks the files running at that moment ("Vite unexpectedly reloaded
        // a test", "iframe did not become ready"). Locally the cache is warm, so the
        // problem only shows up in CI. Arrays are concatenated with vite.config.ts.
        optimizeDeps: {
            include: [
                "react",
                "react/jsx-runtime",
                "react/jsx-dev-runtime",
                "react-dom",
                "react-dom/client",
                "@testing-library/react",
                "@storybook/react",
                "axe-core",
                "cn",
                "class-variance-authority",
                "lucide-react",
                "recharts",
                "react-resizable-panels",
                "react-day-picker",
                "input-otp",
                "embla-carousel-react",
                "@shadcn/react/questionnaire",
                "@shadcn/react/message-scroller",
                "@base-ui/react",
                "@base-ui/react/accordion",
                "@base-ui/react/alert-dialog",
                "@base-ui/react/avatar",
                "@base-ui/react/button",
                "@base-ui/react/checkbox",
                "@base-ui/react/collapsible",
                "@base-ui/react/context-menu",
                "@base-ui/react/dialog",
                "@base-ui/react/direction-provider",
                "@base-ui/react/drawer",
                "@base-ui/react/input",
                "@base-ui/react/menu",
                "@base-ui/react/menubar",
                "@base-ui/react/merge-props",
                "@base-ui/react/navigation-menu",
                "@base-ui/react/popover",
                "@base-ui/react/preview-card",
                "@base-ui/react/progress",
                "@base-ui/react/radio",
                "@base-ui/react/radio-group",
                "@base-ui/react/scroll-area",
                "@base-ui/react/select",
                "@base-ui/react/slider",
                "@base-ui/react/switch",
                "@base-ui/react/tabs",
                "@base-ui/react/toast",
                "@base-ui/react/toggle",
                "@base-ui/react/toggle-group",
                "@base-ui/react/tooltip",
                "@base-ui/react/use-render"
            ]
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