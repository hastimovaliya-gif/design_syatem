import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { CameraPreviewTile } from "@/components/camera-preview-tile";

afterEach(() => cleanup());

describe("CLI-installed Matrix UI Camera Preview Tile", () => {
    it("composes the tile from matrix-ui primitives and overlays its header above the video", () => {
        const { container } = render(
            <CameraPreviewTile cameraName="21 · Warehouse Aisle 3" status="live" src="/camera.mp4" recording />
        );

        expect(container.querySelector('[data-slot="card"]')).toBeTruthy();
        expect(container.querySelector('[data-slot="card-header"]')).toBeTruthy();
        expect(container.querySelector('[data-slot="card-title"]')).toBeTruthy();
        expect(container.querySelector('[data-slot="card-content"]')).toBeTruthy();
        expect(container.querySelector('[data-slot="badge"]')).toBeTruthy();

        const video = container.querySelector("video");
        expect(video).toBeTruthy();
        expect(video?.className).toContain("object-cover");
        expect(container.querySelector('[data-slot="card-header"]')?.className).toContain("absolute");
    });

    it("renders video and the recording indicator in the overlaid header", () => {
        render(<CameraPreviewTile cameraName="Front Gate" status="live" src="/camera.mp4" recording />);
        expect(screen.getByText("Front Gate")).toBeTruthy();
        expect(screen.getByText("REC · NVR")).toBeTruthy();
        expect(document.querySelector("video")?.getAttribute("src")).toBe("/camera.mp4");
    });

    it("renders connecting, offline and no-signal states", () => {
        const { rerender } = render(<CameraPreviewTile cameraName="Loading Dock" status="connecting" />);
        expect(screen.getByText("Connecting...")).toBeTruthy();

        rerender(<CameraPreviewTile cameraName="Parking" status="offline" />);
        expect(screen.getByText("Camera offline")).toBeTruthy();

        rerender(<CameraPreviewTile cameraName="Corridor" status="no-signal" />);
        expect(screen.getByText("No video signal")).toBeTruthy();
    });

    it("invokes retry for an offline camera", () => {
        const onRetry = vi.fn();
        render(<CameraPreviewTile cameraName="Parking" status="offline" onRetry={onRetry} />);
        fireEvent.click(screen.getByRole("button", { name: /retry/i }));
        expect(onRetry).toHaveBeenCalledOnce();
    });

    it("shows stream error details and supports retry and sub-stream actions", () => {
        const onRetry = vi.fn();
        const onUseSubstream = vi.fn();
        render(
            <CameraPreviewTile
                cameraName="Employee Parking"
                status="stream-error"
                errorCode={1003}
                onRetry={onRetry}
                onUseSubstream={onUseSubstream}
            />
        );

        expect(screen.getByText("Can't play this stream")).toBeTruthy();
        expect(screen.getByText(/Error 1003/)).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Retry" }));
        fireEvent.click(screen.getByRole("button", { name: "Use sub-stream" }));
        expect(onRetry).toHaveBeenCalledOnce();
        expect(onUseSubstream).toHaveBeenCalledOnce();
    });

    it("shows decoder-limit state and invokes Use sub-stream", () => {
        const onUseSubstream = vi.fn();
        render(<CameraPreviewTile cameraName="Warehouse Aisle 5" status="too-many-streams" onUseSubstream={onUseSubstream} />);
        expect(screen.getByText("Too many streams to play")).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Use sub-stream" }));
        expect(onUseSubstream).toHaveBeenCalledOnce();
    });

    it("renders an unassigned tile and handles camera drops", () => {
        const onCameraDrop = vi.fn();
        const { container } = render(<CameraPreviewTile status="no-camera" onCameraDrop={onCameraDrop} />);
        expect(screen.getByText("No camera")).toBeTruthy();

        const tile = container.querySelector('[data-component="camera-preview-tile"]');
        expect(tile).toBeTruthy();
        const dataTransfer = new DataTransfer();

        dataTransfer.setData("text/plain", "camera-01");

        fireEvent.drop(tile as HTMLElement, {
            dataTransfer
        });
        expect(onCameraDrop).toHaveBeenCalledOnce();
    });
});
