import * as React from "react";
import type { Preview } from "@storybook/react-vite";

type DocumentGlobals = {
    theme: "light" | "dark";
    direction: "ltr" | "rtl";
    locale: string;
};

/**
 * Applies global document settings to the root HTML element.
 *
 * Root-level settings ensure that portalled Base UI components
 * inherit the same theme, direction and locale as the story.
 */
function DocumentSettings({
    globals,
    children
}: React.PropsWithChildren<{ globals: DocumentGlobals }>) {
    React.useLayoutEffect(() => {
        const html = document.documentElement;

        const hadDark = html.classList.contains("dark");
        const oldDir = html.getAttribute("dir");
        const oldLang = html.getAttribute("lang");

        html.classList.toggle("dark", globals.theme === "dark");
        html.setAttribute("dir", globals.direction);
        html.setAttribute("lang", globals.locale);

        return () => {
            html.classList.toggle("dark", hadDark);

            if (oldDir === null) {
                html.removeAttribute("dir");
            } else {
                html.setAttribute("dir", oldDir);
            }

            if (oldLang === null) {
                html.removeAttribute("lang");
            } else {
                html.setAttribute("lang", oldLang);
            }
        };
    }, [globals.theme, globals.direction, globals.locale]);

    return <>{children}</>;
}

/**
 * Matrix UI shared Storybook preview annotations.
 */
const previewAnnotations: Preview = {
    // Existing Storybook parameters
    parameters: {
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i
            }
        },

        a11y: {
            // todo  - show accessibility violations in the test UI only
            // error - fail CI on accessibility violations
            // off   - disable accessibility checks
            test: "todo"
        }
    },

    // Matrix UI global toolbar configuration
    globalTypes: {
        theme: {
            description: "Matrix UI theme",
            toolbar: {
                title: "Theme",
                items: ["light", "dark"],
                dynamicTitle: true
            }
        },

        direction: {
            description: "Document direction",
            toolbar: {
                title: "Direction",
                items: ["ltr", "rtl"],
                dynamicTitle: true
            }
        },

        locale: {
            description: "Document language",
            toolbar: {
                title: "Locale",
                items: ["en", "ar", "hi"],
                dynamicTitle: true
            }
        }
    },

    // Default Storybook global values
    initialGlobals: {
        theme: "light",
        direction: "ltr",
        locale: "en"
    },

    // Apply global settings at document level
    decorators: [
        (Story, context) => (
            <DocumentSettings
                globals={{
                    theme:
                        context.title === "Foundations/Theme Accessibility Preview"
                            ? "light"
                            : context.globals.theme === "dark"
                                ? "dark"
                                : "light",
                    direction: context.globals.direction === "rtl" ? "rtl" : "ltr",
                    locale: String(context.globals.locale ?? "en")
                }}
            >
                <Story />
            </DocumentSettings>
        )
    ]
};

export default previewAnnotations;