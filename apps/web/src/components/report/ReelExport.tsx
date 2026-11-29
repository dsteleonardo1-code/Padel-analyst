"use client";

import { useEffect, useRef, useState } from "react";
import { canExportReel, loadAccount, recordReel, FREE_REELS_PER_MONTH, priceLine } from "@/lib/account";
import { highlightWindow, paintReel, REEL_H, REEL_W, reelCaption, windowBars } from "@/lib/reel";
import type { IntensityPoint } from "@/lib/sampleVideo";
import { Button } from "../ui";

export function ReelExport({
  src,
  points,
  duration,
  playerName,
}: {
  src: string | null;
  points: IntensityPoint[];
  duration: number;
  playerName: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const account = typeof window === "undefined" ? null : loadAccount();
  const caption = reelCaption(account?.plan ?? "free", account?.name || playerName);

  useEffect(() => {
    return () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [fileUrl]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !src) return;
    let cancel = false;
    const paint = () => {
      if (cancel) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const span = Number.isFinite(video.duration) && video.duration > 0.4 ? video.duration : duration;
      const window = highlightWindow(points, span);
      const bars = windowBars(points, window.start, window.end);
      paintReel(ctx, video, { bars, localTime: 0, watermark: caption.watermark, name: caption.name });
    };
    const onData = () => {
      const span = Number.isFinite(video.duration) && video.duration > 0.4 ? video.duration : duration;
      video.currentTime = highlightWindow(points, span).start;
    };
    video.addEventListener("loadeddata", onData);
    video.addEventListener("seeked", paint);
    return () => {
      cancel = true;
      video.removeEventListener("loadeddata", onData);
      video.removeEventListener("seeked", paint);
    };
  }, [src, points, duration, caption.watermark, caption.name]);

  async function create() {
    const current = loadAccount();
    if (!current) {
      setNote("Accedi con l'email per creare il reel.");
      return;
    }
    if (!canExportReel(current)) {
      setNote(`Hai già il reel di questo mese (${FREE_REELS_PER_MONTH}). ${priceLine()}`);
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!video || !canvas || !ctx || !src) {
      setNote("Il video non è su questo telefono.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const span = Number.isFinite(video.duration) && video.duration > 0.4 ? video.duration : duration;
      const window = highlightWindow(points, span);
      const bars = windowBars(points, window.start, window.end);
      await seek(video, window.start);
      canvas.width = REEL_W;
      canvas.height = REEL_H;
      paintReel(ctx, video, { bars, localTime: 0, watermark: caption.watermark, name: caption.name });
      const stream = canvas.captureStream(30);
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime || "video/webm" }));
      });
      await video.play();
      recorder.start(200);
      const started = performance.now();
      await new Promise<void>((resolve) => {
        const tick = () => {
          const elapsed = (performance.now() - started) / 1000;
          const local = Math.min(window.end - window.start, elapsed);
          paintReel(ctx, video, { bars, localTime: local, watermark: caption.watermark, name: caption.name });
          if (window.start + elapsed >= window.end - 0.04) {
            resolve();
            return;
          }
          requestAnimationFrame(tick);
        };
        tick();
      });
      video.pause();
      recorder.stop();
      const blob = await stopped;
      if (blob.size < 800) throw new Error("Reel vuoto.");
      recordReel(current);
      if (fileUrl) URL.revokeObjectURL(fileUrl);
      setFileUrl(URL.createObjectURL(blob));
      setNote(caption.watermark ? "Reel pronto, con il segno Fondocampo." : `Reel pronto, a nome ${caption.name}.`);
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : "Reel non creato.");
    } finally {
      setBusy(false);
    }
  }

  if (!src) {
    return <p className="text-sm text-mute">Il reel chiede il video su questo telefono.</p>;
  }

  return (
    <section className="space-y-3">
      <h2 className="font-display text-2xl font-extrabold leading-none">Reel 9:16</h2>
      <p className="text-sm text-mute">Il tratto più intenso, con la barra degli scambi. Pausa e stacchi restano colonne basse.</p>
      <canvas
        ref={canvasRef}
        data-testid="reel-canvas"
        width={REEL_W}
        height={REEL_H}
        className="mx-auto w-44 rounded-2xl bg-ink"
      />
      <video ref={videoRef} src={src} playsInline muted preload="auto" className="pointer-events-none fixed left-0 top-0 -z-10 h-24 w-24 opacity-0" />
      <Button data-testid="crea-reel" type="button" className="w-full" disabled={busy} onClick={create}>
        {busy ? "Preparo il reel…" : "Crea reel 9:16"}
      </Button>
      {fileUrl && (
        <a className="block text-center text-sm font-semibold text-lime" href={fileUrl} download="fondocampo-reel.webm">
          Scarica il reel
        </a>
      )}
      {note && <p className="text-sm text-sand">{note}</p>}
    </section>
  );
}

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) return "video/webm;codecs=vp9";
  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp8")) return "video/webm;codecs=vp8";
  if (MediaRecorder.isTypeSupported("video/webm")) return "video/webm";
  return "";
}

function seek(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - time) < 0.08 && video.readyState >= 2) {
      resolve();
      return;
    }
    const done = () => {
      video.removeEventListener("seeked", done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, 1500);
    video.addEventListener("seeked", done);
    video.currentTime = Math.max(0, time);
  });
}
