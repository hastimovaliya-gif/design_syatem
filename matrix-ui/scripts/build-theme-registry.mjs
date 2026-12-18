import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

import { validateThemeCss } from "./theme-css-contract.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageDir = path.resolve(scriptDir, "..");
const sourcePath = path.join(packageDir, "tokens/theme.css");
const templatePath = path.join(packageDir, "registry/base/registry.template.json");
const outputPath = path.join(packageDir, "registry/base/registry.json");

const cssText = await readFile(sourcePath, "utf8");
const template = JSON.parse(await readFile(templatePath, "utf8"));
const root = postcss.parse(cssText, { from: sourcePath });

const { themeNode, lightNode, darkNode } = validateThemeCss(root);

function customProperties(node) {
  const result = {};
  node.walkDecls((decl) => {
    // The registry cssVars map stores names without the leading `--`.
    if (decl.prop.startsWith("--")) result[decl.prop.slice(2)] = decl.value;
  });
  if (!Object.keys(result).length) throw new Error(`No CSS custom properties found in ${node.type} node.`);
  return result;
}

function cssContainerToObject(container) {
  const result = {};
  container.each((node) => {
    if (node.type === "comment") return;
    if (node.type === "decl") {
      result[node.prop] = node.value;
      return;
    }
    if (node.type === "rule") {
      result[node.selector] = cssContainerToObject(node);
      return;
    }
    if (node.type === "atrule") {
      // App imports and Tailwind's custom variant declaration are consumer stylesheet concerns.
      if (["import", "custom-variant"].includes(node.name)) return;
      const key = `@${node.name}${node.params ? ` ${node.params}` : ""}`;
      result[key] = node.nodes ? cssContainerToObject(node) : {};
    }
  });
  return result;
}

const themeItem = template.items?.find((item) => item.name === "theme");
if (!themeItem || themeItem.type !== "registry:base") {
  throw new Error("registry.template.json must contain a registry:base item named theme.");
}

themeItem.cssVars = {
  theme: customProperties(themeNode),
  light: customProperties(lightNode),
  dark: customProperties(darkNode)
};

const excluded = new Set([themeNode, lightNode, darkNode]);
const extraCssRoot = postcss.root();
for (const node of root.nodes) {
  if (!excluded.has(node)) extraCssRoot.append(node.clone());
}
themeItem.css = cssContainerToObject(extraCssRoot);

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify({ $schema: template.$schema, items: template.items }, null, 2)}\n`);
console.log(`Generated ${path.relative(packageDir, outputPath)}`);
