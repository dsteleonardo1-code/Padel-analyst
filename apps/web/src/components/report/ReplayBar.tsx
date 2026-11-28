"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/format";
import { waveformBars, type WaveBar } from "@/lib/intensity";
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
  const trackRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const dragRef = useRef(false);
  const span = duration > 0.4 ? duration : 1;
  const columns = useMemo(
    () => waveformBars(points, shots.map((shot) => ({ tImpact: shot.tImpact, type: shot.type, outcome: shot.outcome })), span, 84),
    [points, shots, span],
  );
  const peaks = useMemo(() => {
    const found = columns.filter((bar, index) => {
      if (!bar.known || bar.e < 0.42) return false;
      const left = columns[index - 1]?.e ?? -1;
      const right = columns[index + 1]?.e ?? -1;
      return bar.e >= left && bar.e >= right;
    });
    found.sort((a, b) => b.e - a.e);
    const picked: WaveBar[] = [];
    for (const bar of found) {
      if (picked.some((item) => Math.abs(item.t - bar.t) < span * 0.06)) continue;
      picked.push(bar);
      if (picked.length === 5) break;
    }
    return picked.sort((a, b) => a.t - b.t);
  }, [columns, span]);
  const [hover, setHover] = useState<{ ratio: number; time: number } | null>(null);
  const [lifted, setLifted] = useState(false);
  const nearPeak = hover != null && peaks.some((peak) => Math.abs(peak.t - hover.time) < span * 0.04);

  useEffect(() => {
    let frame = 0;
    const paint = (time: number) => {
      const ratio = Math.min(1, Math.max(0, time / span));
      const root = colsRef.current;
      if (root) {
        const nodes = root.children;
        for (let index = 0; index < nodes.length; index += 1) {
          const node = nodes[index] as HTMLElement;
          if (node.dataset.peak === "1") continue;
          const at = Number(node.dataset.t);
          node.style.background = at <= time ? "#d6ff3f" : "rgba(255,255,255,0.5)";
        }
      }
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`;
      if (knobRef.current) knobRef.current.style.left = `${ratio * 100}%`;
    };
    const tick = () => {
      if (!dragRef.current) paint(videoRef.current?.currentTime ?? 0);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [span, videoRef, columns]);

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
    if (!preview || preview.readyState < 1 || preview.seeking) return;
    preview.currentTime = Math.min(Math.max(0, time), Number.isFinite(preview.duration) ? preview.duration : span);
  }

  function move(clientX: number, scrub: boolean) {
    const next = timeAt(clientX);
    setHover(next);
    setLifted(true);
    if (scrub) {
      seek(next.time);
      const root = colsRef.current;
      if (root) {
        const nodes = root.children;
        for (let index = 0; index < nodes.length; index += 1) {
          const node = nodes[index] as HTMLElement;
          if (node.dataset.peak === "1") continue;
          node.style.background = Number(node.dataset.t) <= next.time ? "#d6ff3f" : "rgba(255,255,255,0.5)";
        }
      }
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
        className="relative touch-none select-none rounded-2xl bg-[#04110e] px-1.5 pb-2 pt-1.5"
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
          <div className="pointer-events-none absolute bottom-full z-30 mb-2 w-[9.5rem] -translate-x-1/2" style={{ left: `${hover.ratio * 100}%` }}>
            <canvas ref={thumbRef} width={168} height={94} className="aspect-video w-full rounded-xl bg-black shadow-lg" />
            <p className="mt-1 text-center font-display text-sm font-bold tabular-nums">{formatTime(hover.time)}</p>
            {nearPeak && <p className="text-center text-[11px] font-semibold text-lime">Momento intenso</p>}
          </div>
        )}
        <div ref={colsRef} className="flex items-end gap-[2px] transition-[height] duration-200 ease-out" style={{ height: lifted ? 76 : 48 }}>
          {columns.map((bar) => (
            <div
              key={bar.t}
              data-t={bar.t}
              className="min-w-0 flex-1 rounded-t-sm"
              style={{
                height: `${bar.known ? 34 + bar.e * 66 : 28}%`,
                background: "rgba(255,255,255,0.5)",
              }}
            />
          ))}
        </div>
        {peaks.map((peak) => (
          <button
            key={peak.t}
            type="button"
            data-peak="1"
            aria-label={`Momento saliente ${formatTime(peak.t)}`}
            className="absolute z-20 h-3 w-3 -translate-x-1/2 rounded-full border border-ink bg-lime"
            style={{ left: `${(peak.t / span) * 100}%`, top: 2 }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              seek(peak.t);
            }}
          />
        ))}
        <div className="relative mt-1 h-1.5 rounded-full bg-white/25">
          <div ref={fillRef} className="h-full w-full origin-left rounded-full bg-lime" style={{ transform: "scaleX(0)" }} />
          <div ref={knobRef} className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: "0%" }} />
        </div>
      </div>
    </div>
  );
}
