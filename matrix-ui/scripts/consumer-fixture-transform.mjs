
const moduleSpecifierPattern =
    /(\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\(\s*))(["'])([^"'\\\r\n]+)\2/g;

export function removeLeadingUseClientDirective(source) {
    const pattern =
        /^(\uFEFF?)[ \t]*(["'])use client\2;?[ \t]*(?:\r\n|\n|\r)(?:[ \t]*(?:\r\n|\n|\r))?/;

    const match = pattern.exec(source);

    if (!match) return source;

    return `${match[1]}${source.slice(match[0].length)}`;
}

export function createConsumerInstallTransform(
    registryConfig,
    consumerConfig
) {
    if (registryConfig.style !== consumerConfig.style) {
        throw new Error(
            `Style mismatch: registry='${registryConfig.style}', ` +
            `consumer='${consumerConfig.style}'.`
        );
    }

    for (const [label, config] of [
        ["Registry", registryConfig],
        ["Consumer", consumerConfig]
    ]) {
        if (typeof config.rsc !== "boolean") {
            throw new Error(`${label} configuration must define a boolean rsc value.`);
        }

        if (
            !config.aliases ||
            typeof config.aliases !== "object" ||
            Array.isArray(config.aliases)
        ) {
            throw new Error(`${label} configuration has invalid aliases.`);
        }
    }

    const aliasKeys = [
        ...new Set([
            ...Object.keys(registryConfig.aliases),
            ...Object.keys(consumerConfig.aliases)
        ])
    ];

    const aliasMappings = [];

    for (const key of aliasKeys) {
        const from = registryConfig.aliases[key];
        const to = consumerConfig.aliases[key];

        if (
            typeof from !== "string" ||
            !from.trim() ||
            typeof to !== "string" ||
            !to.trim()
        ) {
            throw new Error(
                `Missing or invalid '${key}' alias in registry or consumer config.`
            );
        }

        if (from !== to) {
            aliasMappings.push({ from, to });
        }
    }

    aliasMappings.sort((a, b) => b.from.length - a.from.length);

    function transformSource(source) {
        return source.replace(
            moduleSpecifierPattern,
            (_match, prefix, quote, specifier) => {
                let updatedSpecifier = specifier;

                for (const mapping of aliasMappings) {
                    if (
                        updatedSpecifier === mapping.from ||
                        updatedSpecifier.startsWith(`${mapping.from}/`)
                    ) {
                        updatedSpecifier =
                            mapping.to + updatedSpecifier.slice(mapping.from.length);
                        break;
                    }
                }

                return `${prefix}${quote}${updatedSpecifier}${quote}`;
            }
        );
    }

    function getAcceptedOutputs(source) {
        const rewritten = transformSource(source);
        const outputs = [rewritten];

        // For the observed consumer installation with rsc=false,
        // the CLI output may preserve or remove the leading directive.
        if (consumerConfig.rsc === false) {
            const withoutDirective =
                removeLeadingUseClientDirective(rewritten);

            if (withoutDirective !== rewritten) {
                outputs.push(withoutDirective);
            }
        }

        return outputs;
    }

    return {
        transformSource,
        getAcceptedOutputs,
        aliasMappings
    };
}
