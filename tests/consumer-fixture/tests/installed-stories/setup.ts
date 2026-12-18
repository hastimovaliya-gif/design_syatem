import { beforeAll } from "vitest";
import { setProjectAnnotations } from "@storybook/react";

import previewAnnotations from "../../../../storybook/.storybook/preview-annotations";

import "../../src/test-globals.css";

const annotations = setProjectAnnotations([
    previewAnnotations
]);

beforeAll(annotations.beforeAll);