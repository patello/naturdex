"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface ScannerCameraProps {
  onObservation: (blob: Blob) => void;
  onError: (msg: string | null) => void;
  onStatusChange: (
    s: "idle" | "requesting-camera" | "live" | "processing" | "results",
  ) => void;
}

export function ScannerCamera({
  onObservation,
  onError,
  onStatusChange,
}: ScannerCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<
    "starting" | "live" | "denied"
  >("starting");

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      onStatusChange("requesting-camera");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraState("live");
        onStatusChange("live");
      } catch (err) {
        if (cancelled) return;
        setCameraState("denied");
        onStatusChange("idle");
        onError(
          err instanceof Error && err.name === "NotAllowedError"
            ? "Kamera nekad. Använd filknappen för att ladda upp ett foto istället."
            : null,
        );
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const observation = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onObservation(blob);
    }, "image/jpeg", 0.92);
  }, [onObservation]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onObservation(file);
    e.target.value = "";
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`size-full object-cover ${cameraState === "live" ? "opacity-100" : "opacity-0"}`}
        />

        {cameraState === "starting" && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-500">
            Startar kamera…
          </div>
        )}

        {cameraState === "denied" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-400">
            <span className="text-4xl opacity-50">📷</span>
            <p className="text-sm">
              Kamera otillgänglig. Ladda upp ett befintligt foto istället.
            </p>
          </div>
        )}

        {cameraState === "live" && (
          <>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative aspect-square w-3/4 max-w-xs">
                <CornerBracket className="left-0 top-0 border-l-2 border-t-2" />
                <CornerBracket className="right-0 top-0 border-r-2 border-t-2" />
                <CornerBracket className="left-0 bottom-0 border-b-2 border-l-2" />
                <CornerBracket className="right-0 bottom-0 border-b-2 border-r-2" />
              </div>
            </div>
            <p className="pointer-events-none absolute inset-x-0 top-4 text-center font-mono text-[10px] uppercase tracking-widest text-neon-300/70">
              Rikta mot en art
            </p>
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-white/5 bg-obsidian px-8 py-4">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex size-12 items-center justify-center rounded-full border border-white/10 bg-obsidian-800 text-slate-300 transition-colors hover:bg-obsidian-700"
          aria-label="Välj befintligt foto"
        >
          🖼️
        </button>
        <button
          type="button"
          onClick={observation}
          disabled={cameraState !== "live"}
          className="size-16 rounded-full border-4 border-white bg-neon shadow-lg shadow-neon/30 transition-transform active:scale-95 disabled:opacity-30"
          aria-label="Fotografera"
        />
        <div className="size-12" aria-hidden />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}

function CornerBracket({ className }: { className: string }) {
  return (
    <span
      className={`absolute size-8 border-neon ${className}`}
      aria-hidden
    />
  );
}
