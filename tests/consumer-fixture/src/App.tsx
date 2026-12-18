import * as React from "react";
import hallVideo from "./assets/camera-demo.mp4";

import {
  CameraPreviewTile,
  type CameraPreviewStatus
} from "@/components/camera-preview-tile";

type CameraCell = {
  id: string;
  name: string;
  status: CameraPreviewStatus;
  recording?: boolean;
  selected?: boolean;
  src?: string;
};

const initialCameras: CameraCell[] = [
  { id: "front-gate", name: "01 · Front Gate", status: "live", recording: true, src: hallVideo },
  { id: "lobby", name: "02 · Lobby", status: "live", selected: true, src: hallVideo },
  { id: "reception", name: "03 · Reception", status: "live", recording: true, src: hallVideo },
  { id: "parking", name: "04 · Parking Basement Level 2", status: "offline" },
  { id: "loading-bay", name: "05 · Loading Bay", status: "live", src: hallVideo },
  { id: "warehouse", name: "06 · Warehouse Aisle 1", status: "connecting" },
  { id: "server-room", name: "07 · Server Room", status: "live", recording: true, src: hallVideo },
  { id: "corridor", name: "08 · Corridor East", status: "no-signal" },
  { id: "empty", name: "", status: "no-camera" }
];

export default function App() {
  const [cameras, setCameras] = React.useState(initialCameras);

  const retryCamera = (id: string) => {
    setCameras((current) => current.map((camera) =>
      camera.id === id ? { ...camera, status: "connecting" } : camera
    ));
  };

  const assignCamera = (id: string, event: React.DragEvent<HTMLDivElement>) => {
    const cameraName = event.dataTransfer.getData("text/plain").trim();
    if (!cameraName) return;

    setCameras((current) => current.map((camera) =>
      camera.id === id
        ? { ...camera, name: cameraName, status: "no-signal", recording: false, src: undefined }
        : camera
    ));
  };

  return (
    <main className="dark h-dvh overflow-hidden bg-background p-1 text-foreground">
      <section
        aria-label="CCTV camera monitoring grid"
        className="grid h-full grid-cols-1 grid-rows-9 gap-1 sm:grid-cols-2 sm:grid-rows-5 lg:grid-cols-4 lg:grid-rows-3"
      >
        {cameras.map((camera) => (
          <CameraPreviewTile
            key={camera.id}
            cameraName={camera.name}
            status={camera.status}
            src={camera.src}
            recording={camera.recording}
            selected={camera.selected}
            onRetry={() => retryCamera(camera.id)}
            onCameraDrop={(event) => assignCamera(camera.id, event)}
            className="min-h-0"
          />
        ))}
      </section>
    </main>
  );
}
