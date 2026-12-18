import { describe, expect, it } from "vitest";
import { render } from "../helpers/test-utils";
import { CodeBlock, CodeBlockContent, CodeBlockHeader, CodeBlockTitle } from "@/components/ui/code-block";

describe("CodeBlock consumer contract", () => {
  it("renders code text and generates line-number rows when enabled", () => {
    const { container } = render(
      <CodeBlock>
        <CodeBlockHeader><CodeBlockTitle>example.ts</CodeBlockTitle></CodeBlockHeader>
        <CodeBlockContent lineNumbers startLine={7}>
          {"const first = 1;\nconst second = 2;"}
        </CodeBlockContent>
      </CodeBlock>
    );
    expect(container.querySelector('[data-slot="code-block"]')).toBeTruthy();
    expect(container.querySelectorAll('[data-slot="code-block-line"]')).toHaveLength(2);
    expect(container.textContent).toContain("const second = 2;");
  });
});
