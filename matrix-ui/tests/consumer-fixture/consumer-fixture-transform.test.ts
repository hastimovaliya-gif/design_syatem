
import { describe, expect, it } from "vitest";

import {
    createConsumerInstallTransform,
    removeLeadingUseClientDirective
} from "../../scripts/consumer-fixture-transform.mjs";

const registryConfig = {
    style: "base-vega",
    rsc: false,
    aliases: {
        ui: "@/ui",
        components: "@/components",
        hooks: "@/hooks",
        lib: "@/lib",
        utils: "@/lib/utils"
    }
};

const consumerConfig = {
    style: "base-vega",
    rsc: false,
    aliases: {
        ui: "@/components/ui",
        components: "@/components",
        hooks: "@/hooks",
        lib: "@/lib",
        utils: "@/lib/utils"
    }
};

describe("consumer fixture transformations", () => {
    describe("UI import alias transformation", () => {
        it("rewrites imports, exports, dynamic imports and require calls", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source = [
                'import { Button } from "@/ui/button"',
                'export { Dialog } from "@/ui/dialog"',
                'const load = import("@/ui/lazy")',
                'const common = require("@/ui/common")',
                'import React from "react"'
            ].join("\n");

            const expected = [
                'import { Button } from "@/components/ui/button"',
                'export { Dialog } from "@/components/ui/dialog"',
                'const load = import("@/components/ui/lazy")',
                'const common = require("@/components/ui/common")',
                'import React from "react"'
            ].join("\n");

            expect(transform.transformSource(source)).toBe(expected);
        });

        it("does not rewrite unrelated or partial alias matches", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source = [
                'import A from "@/ui-extra/button"',
                'import B from "@/ui"',
                'import C from "@/ui/button"'
            ].join("\n");

            const expected = [
                'import A from "@/ui-extra/button"',
                'import B from "@/components/ui"',
                'import C from "@/components/ui/button"'
            ].join("\n");

            expect(transform.transformSource(source)).toBe(expected);
        });

        it("keeps unchanged aliases and external imports intact", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source = [
                'import { cn } from "@/lib/utils"',
                'import { useMobile } from "@/hooks/use-mobile"',
                'import React from "react"',
                'import { Button } from "@/ui/button"'
            ].join("\n");

            const result = transform.transformSource(source);

            expect(result).toContain('from "@/lib/utils"');
            expect(result).toContain('from "@/hooks/use-mobile"');
            expect(result).toContain('from "react"');
            expect(result).toContain('from "@/components/ui/button"');
        });

        it("exposes the configured alias mapping count", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            expect(transform.aliasMappings).toEqual([
                {
                    from: "@/ui",
                    to: "@/components/ui"
                }
            ]);
        });
    });

    describe("RSC directive transformation", () => {
        it("accepts both preserved and removed directives when rsc is false", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source = [
                '"use client"',
                "",
                'import React from "react"',
                'export const value = "original"'
            ].join("\n");

            const outputs = transform.getAcceptedOutputs(source);

            expect(outputs).toHaveLength(2);
            expect(outputs[0]).toContain('"use client"');
            expect(outputs[1]).not.toContain('"use client"');

            expect(outputs[0]).toContain('export const value = "original"');
            expect(outputs[1]).toContain('export const value = "original"');
        });

        it("accepts only one output when no client directive exists", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source = 'import React from "react"\nexport const value = 1';

            expect(transform.getAcceptedOutputs(source)).toEqual([source]);
        });

        it("preserves the directive when consumer rsc is true", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                {
                    ...consumerConfig,
                    rsc: true
                }
            );

            const source = '"use client"\n\nimport React from "react"';

            expect(transform.getAcceptedOutputs(source)).toEqual([source]);
        });

        it("removes the directive and adjacent blank line", () => {
            const source =
                '"use client"\n\nimport React from "react"\n';

            expect(removeLeadingUseClientDirective(source)).toBe(
                'import React from "react"\n'
            );
        });

        it("supports BOM, single quotes, semicolons and CRLF", () => {
            const source =
                '\uFEFF\'use client\';\r\n\r\nimport React from "react"\r\n';

            expect(removeLeadingUseClientDirective(source)).toBe(
                '\uFEFFimport React from "react"\r\n'
            );
        });

        it("does not remove a directive following another statement", () => {
            const source =
                '/* Header */\n"use client"\nimport React from "react"';

            expect(removeLeadingUseClientDirective(source)).toBe(source);
        });
    });

    describe("strict source parity", () => {
        it("does not accept arbitrary component implementation changes", () => {
            const transform = createConsumerInstallTransform(
                registryConfig,
                consumerConfig
            );

            const source =
                '"use client"\n\nexport function Demo() { return "original" }\n';

            const accepted = transform.getAcceptedOutputs(source);
            const modified = accepted.map((output) =>
                output.replace("original", "modified")
            );

            for (const output of modified) {
                expect(accepted).not.toContain(output);
            }
        });

        it("rejects registry and consumer style mismatch", () => {
            expect(() =>
                createConsumerInstallTransform(
                    registryConfig,
                    {
                        ...consumerConfig,
                        style: "different-style"
                    }
                )
            ).toThrow(/Style mismatch/);
        });

        it("rejects missing consumer aliases", () => {
            expect(() =>
                createConsumerInstallTransform(
                    registryConfig,
                    {
                        ...consumerConfig,
                        aliases: {
                            ...consumerConfig.aliases,
                            hooks: undefined
                        }
                    }
                )
            ).toThrow(/hooks/);
        });
    });
});
