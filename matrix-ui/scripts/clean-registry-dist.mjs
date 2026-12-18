
import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const outputDirectory = fileURLToPath(
    new URL("../dist/r", import.meta.url),
);

rmSync(outputDirectory, {
    recursive: true,
    force: true,
});

console.log("Cleaned registry distribution directory.");
