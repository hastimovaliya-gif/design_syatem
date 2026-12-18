import type { Meta, StoryObj } from "@storybook/react";
import { ArrowRight, Plus } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

const meta = {
    title: "UI/Button",
    component: Button,
    tags: ["autodocs"]
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

const variants = [
    "default",
    "secondary",
    "outline",
    "ghost",
    "destructive",
    "link"
] as const;

export const Default: Story = {
    args: {
        children: "Continue"
    }
};

export const Variants: Story = {
    render: () => (
        <div className="flex flex-wrap items-center gap-3">
            {variants.map((variant) => (
                <Button key={variant} variant={variant}>
                    {variant}
                </Button>
            ))}
        </div>
    )
};

export const Sizes: Story = {
    render: () => (
        <div className="flex flex-wrap items-center gap-3">
            <Button size="xs">Extra small</Button>
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon-xs" aria-label="Add extra small">
                <Plus aria-hidden="true" />
            </Button>
            <Button size="icon-sm" aria-label="Add small">
                <Plus aria-hidden="true" />
            </Button>
            <Button size="icon" aria-label="Add">
                <Plus aria-hidden="true" />
            </Button>
            <Button size="icon-lg" aria-label="Add large">
                <Plus aria-hidden="true" />
            </Button>
        </div>
    )
};

export const WithIcons: Story = {
    render: () => (
        <div className="flex flex-wrap items-center gap-3">
            <Button>
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add item
            </Button>
            <Button variant="outline">
                Continue
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button size="sm">
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add small item
            </Button>
            <Button size="xs">
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add
            </Button>
        </div>
    )
};

export const Saving: Story = {
    args: {
        children: "Saving...",
        disabled: true
    }
};

export const Disabled: Story = {
    args: {
        children: "Unavailable",
        disabled: true
    }
};

export const Link: Story = {
    render: () => (
        <a
            href="#button-documentation"
            className={buttonVariants({ variant: "link" })}
        >
            Read component documentation
        </a>
    )
};

export const RightToLeft: Story = {
    render: () => (
        <div dir="rtl" className="inline-flex items-center gap-3">
            <Button>
                <ArrowRight data-icon="inline-start" aria-hidden="true" />
                متابعة
            </Button>
            <Button variant="outline">
                حفظ التغييرات
                <Plus data-icon="inline-end" aria-hidden="true" />
            </Button>
        </div>
    )
};

export const Submit: Story = {
    render: () => (
        <form
            className="flex items-center gap-3"
            onSubmit={(event) => event.preventDefault()}
        >
            <Button type="submit">Save changes</Button>
        </form>
    )
};
