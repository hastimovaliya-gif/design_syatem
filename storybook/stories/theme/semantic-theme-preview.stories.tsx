import type { Meta, StoryObj } from "@storybook/react";

const meta = {
  title: "Foundations/Theme Accessibility Preview",
  parameters: {
    layout: "fullscreen"
  },
  tags: ["autodocs"]
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const semanticPairs = [
  ["Background", "bg-background", "text-foreground"],
  ["Card", "bg-card", "text-card-foreground"],
  ["Popover", "bg-popover", "text-popover-foreground"],
  ["Primary", "bg-primary", "text-primary-foreground"],
  ["Secondary", "bg-secondary", "text-secondary-foreground"],
  ["Muted", "bg-muted", "text-muted-foreground"],
  ["Accent", "bg-accent", "text-accent-foreground"],
  ["Destructive", "bg-destructive", "text-destructive-foreground"],
  ["Sidebar", "bg-sidebar", "text-sidebar-foreground"],
  ["Sidebar primary", "bg-sidebar-primary", "text-sidebar-primary-foreground"],
  ["Sidebar accent", "bg-sidebar-accent", "text-sidebar-accent-foreground"]
] as const;

function ThemeModePreview({ mode }: { mode: "Light" | "Dark" }) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-border bg-background p-5 text-foreground ${mode === "Dark" ? "dark" : ""}`}
    >
      <header className="mb-4">
        <h2 className="text-lg font-semibold">{mode} mode</h2>
        <p className="text-sm text-muted-foreground">
          Inspect semantic foreground/background pairs and component boundaries.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {semanticPairs.map(([label, backgroundClass, foregroundClass]) => (
          <article
            className={`rounded-md border border-border p-4 ${backgroundClass} ${foregroundClass}`}
            key={label}
          >
            <h3 className="font-semibold">{label}</h3>
            <p className="mt-1 text-sm">Sample body text for contrast review.</p>
            <p className="mt-2 text-xs">Secondary sample · 12px</p>
          </article>
        ))}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-input bg-background p-3 text-foreground">
          <p className="text-sm font-medium">Input boundary sample</p>
          <p className="mt-1 text-sm text-muted-foreground">Review the border against its surface.</p>
        </div>
        <div className="rounded-md border border-border bg-card p-3 text-card-foreground">
          <p className="text-sm font-medium">Card boundary sample</p>
          <p className="mt-1 text-sm text-muted-foreground">Review the separation from the page.</p>
        </div>
      </div>

      <div className="mt-5 rounded-md border border-border bg-background p-4">
        <p className="mb-3 text-sm font-medium text-foreground">Focus indicator reference</p>
        <button
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground ring-2 ring-ring ring-offset-2 ring-offset-background"
          type="button"
        >
          Focus ring sample
        </button>
        <p className="mt-3 text-xs text-muted-foreground">
          Static ring preview only. Keyboard focus behavior is tested separately in the consumer fixture.
        </p>
      </div>
    </section>
  );
}

export const LightAndDark: Story = {
  render: () => (
    <div className="grid gap-6 bg-background p-6 text-foreground xl:grid-cols-2">
      <ThemeModePreview mode="Light" />
      <ThemeModePreview mode="Dark" />
    </div>
  )
};
