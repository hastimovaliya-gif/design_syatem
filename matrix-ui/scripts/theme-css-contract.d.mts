import type { AtRule, Root, Rule } from "postcss";

export declare function validateThemeCss(root: Root): {
  themeNode: AtRule;
  lightNode: Rule;
  darkNode: Rule;
};
