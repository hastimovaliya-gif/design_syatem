import type { Meta, StoryObj } from "@storybook/react";

import { Separator } from "@/components/ui/separator";

const meta = {
    title: "UI/Separator",
    component: Separator,
    tags: ["autodocs"],
    args: {
        orientation: "horizontal"
    }
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Horizontal: Story = {
    render: () => (
        <div className="w-full">
            <Separator orientation="horizontal" />
        </div>
    )
};

export const Vertical: Story = {
    render: () => (
        <div className="flex h-16 gap-4">
            <span>Before</span>
            <Separator orientation="vertical" />
            <span>After</span>
        </div>
    )
};

export const Decorative: Story = {
    render: () => (
        <div className="space-y-4">
            <span>First section</span>
            <Separator aria-hidden="true" data-testid="decorative-separator" />
            <span>Second section</span>
        </div>
    )
};
