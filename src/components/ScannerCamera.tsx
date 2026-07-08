"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FaBolt, FaGear, FaRotate, FaCamera, FaImage } from "react-icons/fa6";

interface ScannerCameraProps {
  onObservation: (blob: Blob) => void;
  onError: (msg: string | null) => void;
}

export function ScannerCamera({ onObservation, onError }: ScannerCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<"starting" | "live" | "denied">(
    "starting",
  );
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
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
      } catch (err) {
        if (cancelled) return;
        setCameraState("denied");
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
  }, [facingMode, onError]);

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

  function handleFlip() {
    setFacingMode((f) => (f === "environment" ? "user" : "environment"));
    setCameraState("starting");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onObservation(file);
    e.target.value = "";
  }

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-black">
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${
            cameraState === "live" ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Vignette */}
        <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-t from-black/50 via-transparent to-black/35" />

        {/* 3x3 rule-of-thirds grid */}
        {cameraState === "live" && (
          <div className="pointer-events-none absolute inset-0 z-10 opacity-20">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white" />
          </div>
        )}

        {/* Focus reticle */}
        {cameraState === "live" && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div
              className="size-20 animate-ping rounded-full border-2 border-yellow-400/50"
              style={{ animationDuration: "3s" }}
            />
          </div>
        )}

        {cameraState === "starting" && (
          <div className="absolute inset-0 z-20 flex items-center justify-center text-sm text-slate-300">
            Startar kamera…
          </div>
        )}

        {cameraState === "denied" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
            <span className="text-4xl opacity-50">📷</span>
            <p className="text-sm">
              Kamera otillgänglig. Ladda upp ett befintligt foto istället.
            </p>
          </div>
        )}

        {/* Top control strip */}
        {cameraState === "live" && (
          <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-black/35 p-4 text-white">
            <span className="font-mono text-xs tracking-wider">
              <FaBolt className="mr-1.5 inline" />
              HDR
            </span>
            <span className="rounded-full bg-black/60 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              Kamera aktiv
            </span>
            <FaGear className="text-slate-300" />
          </div>
        )}

        {/* Shutter floor */}
        {cameraState === "live" && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between px-6 pb-6 pt-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex size-11 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Välj befintligt foto"
            >
              <FaImage className="text-lg" />
            </button>

            <button
              type="button"
              onClick={observation}
              className="rounded-full border-4 border-white bg-transparent p-1.5 transition active:scale-95"
              aria-label="Fotografera"
            >
              <div className="flex size-14 items-center justify-center rounded-full bg-white">
                <FaCamera className="text-xl text-slate-800" />
              </div>
            </button>

            <button
              type="button"
              onClick={handleFlip}
              className="flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Vänd kamera"
            >
              <FaRotate className="text-lg" />
            </button>
          </div>
        )}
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
