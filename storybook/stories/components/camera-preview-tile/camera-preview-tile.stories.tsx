import type { Meta, StoryObj } from "@storybook/react";
import { CameraPreviewTile } from "@/components/camera-preview-tile";

const meta = {
    title: "Components/Camera Preview Tile",
    component: CameraPreviewTile,
    parameters: {
        layout: "fullscreen"
    },
    decorators: [
        (Story) => (
            <div className="dark h-[320px] w-full bg-background p-1">
                <Story />
            </div>
        )
    ],
    tags: ["autodocs"],
    argTypes: {
        status: {
            control: "select",
            options: ["live", "recorded", "connecting", "offline", "no-signal", "no-camera", "stream-error", "too-many-streams"]
        }
    }
} satisfies Meta<typeof CameraPreviewTile>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LiveVideo: Story = {
    args: {
        cameraName: "21 · Warehouse Aisle 3",
        status: "live",
        src: "/media/hall.mp4",
        recording: true,
        selected: false
    }
};

export const SelectedVideo: Story = {
    args: {
        cameraName: "20 · Loading Dock",
        status: "live",
        src: "/media/hall.mp4",
        selected: true
    }
};

export const Offline: Story = {
    args: {
        cameraName: "27 · Warehouse Aisle 8",
        status: "offline",
        offlineMessage: "Can't reach 192.168.1.24. Check its power and network.",
        onRetry: () => undefined
    }
};

export const Connecting: Story = {
    args: {
        cameraName: "22 · Warehouse Aisle 4",
        status: "connecting"
    }
};

export const NoVideoSignal: Story = {
    args: {
        cameraName: "08 · Corridor East",
        status: "no-signal"
    }
};

export const StreamError: Story = {
    args: {
        cameraName: "19 · Employee Parking",
        status: "stream-error",
        errorCode: 1003,
        errorMessage: "The stream format may be unsupported.",
        onRetry: () => undefined,
        onUseSubstream: () => undefined
    }
};

export const TooManyStreams: Story = {
    args: {
        cameraName: "23 · Warehouse Aisle 5",
        status: "too-many-streams",
        onUseSubstream: () => undefined
    }
};

export const NoCamera: Story = {
    args: {
        cameraName: "",
        status: "no-camera"
    }
};
