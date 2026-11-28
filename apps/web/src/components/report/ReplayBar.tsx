"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/format";
import { areaPath, intensityCurve } from "@/lib/intensity";
import type { IntensityPoint } from "@/lib/sampleVideo";
import type { Shot } from "@/lib/types";

export function ReplayBar({
  videoRef,
  src,
  points,
  shots,
  duration,
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  src: string | null;
  points: IntensityPoint[];
  shots: Shot[];
  duration: number;
}) {
  const clipId = useId().replace(/:/g, "");
  const trackRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<SVGRectElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const dragRef = useRef(false);
  const span = duration > 0.4 ? duration : 1;
  const curve = useMemo(
    () => intensityCurve(points, shots.map((shot) => ({ tImpact: shot.tImpact, type: shot.type, outcome: shot.outcome })), span),
    [points, shots, span],
  );
  const path = useMemo(() => areaPath(curve.samples, span), [curve.samples, span]);
  const [hover, setHover] = useState<{ ratio: number; time: number } | null>(null);
  const [lifted, setLifted] = useState(false);
  const nearPeak = hover != null && curve.peaks.some((peak) => Math.abs(peak.t - hover.time) < span * 0.035);

  useEffect(() => {
    let frame = 0;
    const paint = (time: number) => {
      const ratio = Math.min(1, Math.max(0, time / span));
      if (clipRef.current) clipRef.current.setAttribute("width", String(ratio * 1000));
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`;
      if (knobRef.current) knobRef.current.style.left = `${ratio * 100}%`;
    };
    const tick = () => {
      if (!dragRef.current) paint(videoRef.current?.currentTime ?? 0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [span, videoRef]);

  function timeAt(clientX: number) {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width < 1) return { ratio: 0, time: 0 };
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return { ratio, time: ratio * span };
  }

  function seek(time: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(0, time), Number.isFinite(video.duration) ? video.duration : span);
  }

  function showThumb(time: number) {
    const preview = previewRef.current;
    if (!preview || preview.readyState < 1) return;
    if (preview.seeking) return;
    preview.currentTime = Math.min(Math.max(0, time), Number.isFinite(preview.duration) ? preview.duration : span);
  }

  function move(clientX: number, scrub: boolean) {
    const next = timeAt(clientX);
    setHover(next);
    setLifted(true);
    if (cursorRef.current) cursorRef.current.style.left = `${next.ratio * 100}%`;
    if (scrub) {
      seek(next.time);
      if (clipRef.current) clipRef.current.setAttribute("width", String(next.ratio * 1000));
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${next.ratio})`;
      if (knobRef.current) knobRef.current.style.left = `${next.ratio * 100}%`;
    }
    showThumb(next.time);
  }

  return (
    <div className="px-3 pb-3">
      {src && (
        <video
          ref={previewRef}
          src={src}
          muted
          playsInline
          preload="metadata"
          className="pointer-events-none fixed h-px w-px opacity-0"
          onSeeked={(event) => {
            const canvas = thumbRef.current;
            const ctx = canvas?.getContext("2d");
            if (!canvas || !ctx) return;
            ctx.drawImage(event.currentTarget, 0, 0, canvas.width, canvas.height);
          }}
        />
      )}
      <div
        ref={trackRef}
        className="relative touch-none select-none"
        aria-label="Posizione nel video"
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).dataset.peak === "1") return;
          dragRef.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          move(event.clientX, true);
        }}
        onPointerMove={(event) => {
          if (dragRef.current) move(event.clientX, true);
          else if (event.pointerType === "mouse") move(event.clientX, false);
        }}
        onPointerUp={(event) => {
          dragRef.current = false;
          if (event.pointerType !== "mouse") setLifted(false);
        }}
        onPointerLeave={() => {
          if (dragRef.current) return;
          setHover(null);
          setLifted(false);
        }}
      >
        {hover && (
          <div
            className="pointer-events-none absolute bottom-full z-30 mb-2 w-[9.5rem] -translate-x-1/2"
            style={{ left: `${hover.ratio * 100}%` }}
          >
            <canvas ref={thumbRef} width={168} height={94} className="aspect-video w-full rounded-xl bg-black shadow-lg" />
            <p className="mt-1 text-center font-display text-sm font-bold tabular-nums">{formatTime(hover.time)}</p>
            {nearPeak && <p className="text-center text-[11px] font-semibold text-lime">Momento intenso</p>}
          </div>
        )}
        <div className={`relative transition-[height] duration-200 ease-out ${lifted ? "h-20" : "h-12"}`}>
          <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="h-full w-full overflow-visible">
            <defs>
              <clipPath id={clipId}>
                <rect ref={clipRef} x="0" y="0" width="0" height="100" />
              </clipPath>
            </defs>
            <path d={path} fill="rgba(244,239,228,0.22)" />
            <path d={path} fill="#d6ff3f" clipPath={`url(#${clipId})`} />
          </svg>
          <div ref={cursorRef} className={`pointer-events-none absolute bottom-0 top-0 w-px bg-white/80 ${hover ? "opacity-100" : "opacity-0"}`} />
          {curve.peaks.map((peak) => (
            <button
              key={peak.t}
              type="button"
              data-peak="1"
              aria-label={`Momento saliente ${formatTime(peak.t)}`}
              className="absolute z-20 h-3.5 w-3.5 -translate-x-1/2 rounded-full border border-ink bg-lime shadow-[0_0_0_3px_rgba(214,255,63,0.25)]"
              style={{ left: `${(peak.t / span) * 100}%`, bottom: `${peak.y * 100}%` }}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                seek(peak.t);
              }}
            />
          ))}
        </div>
        <div className="relative -mt-px h-1.5 rounded-full bg-white/20">
          <div ref={fillRef} className="h-full w-full origin-left rounded-full bg-lime" style={{ transform: "scaleX(0)" }} />
          <div
            ref={knobRef}
            className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
            style={{ left: "0%" }}
          />
        </div>
      </div>
    </div>
  );
}
