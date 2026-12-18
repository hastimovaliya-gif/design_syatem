
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
    {
        ignores: [
            "**/node_modules/**",
            "**/dist/**",
            "**/storybook-static/**",
            "**/coverage/**",
            "**/playwright-report/**",
            "**/test-results/**"
        ]
    },
    {
        files: ["**/*.{js,mjs,cjs,jsx,ts,tsx}"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: {
                ...globals.browser,
                ...globals.node
            }
        }
    },
    {
        ...js.configs.recommended,
        files: ["**/*.{js,mjs,cjs,jsx}"]
    },
    ...tseslint.configs.recommended,
    reactHooks.configs.flat.recommended
);
