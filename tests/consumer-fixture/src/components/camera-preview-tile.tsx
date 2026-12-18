import * as React from "react";
import {
    AlertTriangle,
    Camera,
    CameraOff,
    Circle,
    CirclePlus,
    Pause,
    RefreshCw,
    VideoOff
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export type CameraPreviewStatus =
    | "live"
    | "recorded"
    | "connecting"
    | "offline"
    | "no-signal"
    | "no-camera"
    | "stream-error"
    | "too-many-streams";

export interface CameraPreviewTileProps extends Omit<React.ComponentProps<"div">, "children"> {
    /** Camera name shown in the overlay header. Omit for an unassigned tile. */
    cameraName?: string;
    /** Optional camera location retained for consumer compatibility. */
    location?: string;
    /** Camera connection and playback state. */
    status?: CameraPreviewStatus;
    /** Browser-compatible video URL, including a Vite-imported local MP4. */
    src?: string;
    /** An established WebRTC stream. Takes precedence over src. */
    stream?: MediaStream | null;
    /** Optional poster shown while the video is loading. */
    poster?: string;
    /** Show the REC · NVR badge independently from connection status. */
    recording?: boolean;
    /** Recording badge text. Defaults to REC · NVR. */
    recordingLabel?: string;
    /** Highlight this tile as selected. */
    selected?: boolean;
    /** Optional offline explanation. */
    offlineMessage?: string;
    /** Optional no-signal explanation. */
    noSignalMessage?: string;
    /** Playback error code displayed in the stream-error state. */
    errorCode?: string | number;
    /** Playback error explanation. */
    errorMessage?: string;
    /** Decoder-limit explanation. */
    decoderLimitMessage?: string;
    /** Called when Retry is selected for offline or failed playback. */
    onRetry?: () => void;
    /** Called when Use sub-stream is selected. Parent owns stream selection. */
    onUseSubstream?: () => void;
    /** Called when a camera is dropped onto an unassigned tile. */
    onCameraDrop?: React.DragEventHandler<HTMLDivElement>;
    /** Request native video autoplay. Defaults to true. */
    autoPlay?: boolean;
    /** Mute video audio. Defaults to true for autoplay compatibility. */
    muted?: boolean;
    /** Backward-compatible alias for muted. */
    defaultMuted?: boolean;
    /** Loop local/demo footage. Defaults to true. */
    loop?: boolean;
    /** Called when the browser cannot load or decode the stream. */
    onVideoError?: (error: MediaError | null) => void;
    /** Backward-compatible playback error callback. */
    onPlaybackError?: (error: MediaError | null) => void;
    /** Called when native playback starts or pauses. */
    onPlaybackChange?: (isPlaying: boolean) => void;
}

export function CameraPreviewTile({
    cameraName,
    location,
    status,
    src,
    stream,
    poster,
    recording = false,
    recordingLabel = "REC · NVR",
    selected = false,
    offlineMessage = "Check its power and network.",
    noSignalMessage = "The camera is connected but not sending a picture.",
    errorCode,
    errorMessage = "The stream format may be unsupported.",
    decoderLimitMessage = "This PC reached its decoding limit. Switch to sub-stream to show more cameras.",
    onRetry,
    onUseSubstream,
    onCameraDrop,
    autoPlay = true,
    muted,
    defaultMuted,
    loop = true,
    onVideoError,
    onPlaybackError,
    onPlaybackChange,
    className,
    onDragOver,
    onDragLeave,
    onDrop,
    ...rootProps
}: CameraPreviewTileProps) {
    const tileRef = React.useRef<HTMLDivElement>(null);
    const videoRef = React.useRef<HTMLVideoElement>(null);
    const [isDragActive, setIsDragActive] = React.useState(false);
    const [hasVideoError, setHasVideoError] = React.useState(false);

    const resolvedMuted = muted ?? defaultMuted ?? true;
    const hasSource = Boolean(stream || src);
    const resolvedStatus: CameraPreviewStatus = status ?? (hasSource ? "live" : "no-camera");
    const isVideoStatus = resolvedStatus === "live" || resolvedStatus === "recorded";
    const effectiveStatus: CameraPreviewStatus = hasVideoError && isVideoStatus ? "stream-error" : resolvedStatus;
    const shouldRenderVideo = isVideoStatus && hasSource && !hasVideoError;

    React.useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream ?? null;
        setHasVideoError(false);

        return () => {
            if (video.srcObject === stream) video.srcObject = null;
        };
    }, [stream, src]);

    const handleVideoError = (event: React.SyntheticEvent<HTMLVideoElement>) => {
        const mediaError = event.currentTarget.error;
        setHasVideoError(true);
        onVideoError?.(mediaError);
        onPlaybackError?.(mediaError);
    };

    const handleRetry = () => {
        // Clear a locally detected playback error. When the video remounts,
        // the browser reloads its source and honors the autoPlay prop.
        setHasVideoError(false);
        onRetry?.();
    };

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        if (effectiveStatus === "no-camera") {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setIsDragActive(true);
        }
        onDragOver?.(event);
    };

    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
        setIsDragActive(false);
        onDragLeave?.(event);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        if (effectiveStatus === "no-camera") {
            event.preventDefault();
            setIsDragActive(false);
            onCameraDrop?.(event);
        }
        onDrop?.(event);
    };

    const isRecordingVisible = recording && (effectiveStatus === "live" || effectiveStatus === "recorded");

    return (
        <Card
            {...rootProps}
            ref={tileRef}
            data-component="camera-preview-tile"
            data-camera-status={effectiveStatus}
            data-selected={selected ? "true" : "false"}
            className={cn(
                "dark relative isolate flex h-full min-h-[180px] min-w-0 flex-col gap-0 overflow-hidden rounded-md border-2 border-background bg-[#171d22] p-0 py-0 text-foreground shadow-none",
                selected && "border-violet-500 ring-1 ring-violet-500",
                isDragActive && "border-primary ring-2 ring-primary",
                effectiveStatus === "no-camera" && "border-dashed",
                className
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {/* The video occupies the entire tile; the header is layered over it. */}
            <CardContent
                className="absolute inset-0 z-0 m-0 flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-none bg-[#171d22] p-0"
                aria-label={cameraName ? `${cameraName} camera preview` : "Unassigned camera preview"}
                aria-busy={effectiveStatus === "connecting"}
            >
                {shouldRenderVideo ? (
                    <video
                        ref={videoRef}
                        src={stream ? undefined : src}
                        poster={poster}
                        autoPlay={autoPlay}
                        muted={resolvedMuted}
                        loop={loop}
                        playsInline
                        preload="metadata"
                        aria-label={cameraName ? `Video feed from ${cameraName}` : "Camera video feed"}
                        className="absolute inset-0 size-full bg-[#171d22] object-cover"
                        onPlay={() => onPlaybackChange?.(true)}
                        onPause={() => onPlaybackChange?.(false)}
                        onError={handleVideoError}
                    />
                ) : null}

                {effectiveStatus === "connecting" ? (
                    <div className="flex flex-col items-center gap-2 text-center text-white">
                        <Spinner className="size-7 text-white/80" />
                        <p className="text-sm font-medium">Connecting...</p>
                    </div>
                ) : null}

                {effectiveStatus === "offline" ? (
                    <div className="flex max-w-[88%] flex-col items-center gap-2 px-4 py-6 text-center text-white">
                        <span className="flex size-16 items-center justify-center rounded-xl bg-black/20 text-slate-400">
                            <CameraOff aria-hidden="true" className="size-9" />
                        </span>
                        <p className="text-sm font-medium">Camera offline</p>
                        <p className="text-xs text-white/60">{offlineMessage}</p>
                        <Button type="button" size="sm" variant="secondary" onClick={handleRetry}>
                            <RefreshCw aria-hidden="true" className="size-3.5" />
                            Retry
                        </Button>
                    </div>
                ) : null}

                {effectiveStatus === "no-signal" || ((effectiveStatus === "live" || effectiveStatus === "recorded") && !hasSource) ? (
                    <div className="flex max-w-[88%] flex-col items-center gap-2 px-4 py-6 text-center text-white">
                        <span className="flex size-16 items-center justify-center rounded-xl bg-black/20 text-slate-400">
                            <VideoOff aria-hidden="true" className="size-9" />
                        </span>
                        <p className="text-sm font-medium">No video signal</p>
                        <p className="text-xs text-white/60">{noSignalMessage}</p>
                    </div>
                ) : null}

                {effectiveStatus === "stream-error" ? (
                    <div className="flex max-w-[90%] flex-col items-center gap-2 px-4 py-6 text-center text-white" role="alert">
                        <AlertTriangle aria-hidden="true" className="size-8 text-white/80" />
                        <p className="text-sm font-medium">Can't play this stream</p>
                        <p className="text-xs text-white/60">
                            {errorCode !== undefined && errorCode !== "" ? `Error ${errorCode}. ` : ""}
                            {errorMessage}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <Button type="button" size="sm" variant="secondary" onClick={handleRetry}>
                                Retry
                            </Button>
                            {onUseSubstream ? (
                                <Button type="button" size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={onUseSubstream}>
                                    Use sub-stream
                                </Button>
                            ) : null}
                        </div>
                    </div>
                ) : null}

                {effectiveStatus === "too-many-streams" ? (
                    <div className="flex max-w-[90%] flex-col items-center gap-2 px-4 py-6 text-center text-white" role="status">
                        <Pause aria-hidden="true" className="size-8 text-white/80" />
                        <p className="text-sm font-medium">Too many streams to play</p>
                        <p className="text-xs text-white/60">{decoderLimitMessage}</p>
                        {onUseSubstream ? (
                            <Button type="button" size="sm" variant="secondary" onClick={onUseSubstream}>
                                Use sub-stream
                            </Button>
                        ) : null}
                    </div>
                ) : null}

                {effectiveStatus === "no-camera" ? (
                    <div className={cn("flex max-w-[90%] flex-col items-center gap-2 px-4 py-6 text-center text-white", isDragActive && "text-primary")}>
                        <span className="relative flex size-16 items-center justify-center rounded-xl bg-black/20 text-slate-400">
                            <Camera aria-hidden="true" className="size-9" />
                            <CirclePlus aria-hidden="true" className="absolute -bottom-1 -right-1 size-5 rounded-full bg-[#171d22] text-primary" />
                        </span>
                        <p className="text-sm font-medium">No camera</p>
                        <p className="text-xs text-white/60">
                            {isDragActive ? "Release to assign this camera" : "Drag a camera here, or double-click one in the list"}
                        </p>
                    </div>
                ) : null}
            </CardContent>

            <CardHeader className="absolute inset-x-0 top-0 z-10 flex h-8 min-h-8 flex-row items-center justify-between gap-2 space-y-0 rounded-none bg-black/65 px-2 py-1 backdrop-blur-[2px]">
                <CardTitle className="min-w-0 truncate text-xs font-medium leading-none text-white" title={location}>
                    {cameraName ?? ""}
                </CardTitle>
                {isRecordingVisible ? (
                    <Badge
                        variant="destructive"
                        className="h-5 shrink-0 gap-1 rounded-sm px-2 py-0 text-[10px] font-semibold leading-none"
                        aria-label={`Recording ${recordingLabel}`}
                    >
                        <Circle aria-hidden="true" className="size-1.5 fill-current stroke-current" />
                        {recordingLabel}
                    </Badge>
                ) : null}
            </CardHeader>
        </Card>
    );
}
