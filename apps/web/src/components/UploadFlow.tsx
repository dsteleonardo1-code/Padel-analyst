"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { canAnalyse, FREE_ANALYSES_PER_MONTH, loadAccount, priceLine, recordAnalysis } from "@/lib/account";
import { framingFromFrame } from "@/lib/framing";
import { analyzeVideoElement } from "@/lib/analyzeVideo";
import { uid } from "@/lib/format";
import { saveVideo } from "@/lib/storage";
import type { Match, Rally, SessionKind, Shot, Sport } from "@/lib/types";
import { EmailSignIn } from "./EmailSignIn";
import { useStore } from "./Store";
import { useAccount } from "./useAccount";
import { Button } from "./ui";

export function UploadFlow() {
  const router = useRouter();
  const { state, upsertPlayer, upsertMatch } = useStore();
  const { account, ready } = useAccount();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sport, setSport] = useState<Sport>("padel");
  const [kind, setKind] = useState<SessionKind>("match");
  const [step, setStep] = useState<"load" | "who" | "run">("load");
  const [file, setFile] = useState<File | null>(null);
  const [hint, setHint] = useState<{ x: number; y: number } | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [framing, setFraming] = useState("");

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (step !== "who" || !video || !canvas || !file) return;
    const url = URL.createObjectURL(file);
    video.src = url;
    const paint = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx || video.readyState < 2) return;
      canvas.width = 720;
      canvas.height = 405;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      setFraming(framingFromFrame(image.data, canvas.width, canvas.height).message);
    };
    const onData = () => {
      const target = Math.min(0.8, Number.isFinite(video.duration) ? video.duration / 3 : 0.4);
      video.currentTime = target;
    };
    video.addEventListener("loadeddata", onData);
    video.addEventListener("seeked", paint);
    return () => {
      video.removeEventListener("loadeddata", onData);
      video.removeEventListener("seeked", paint);
      URL.revokeObjectURL(url);
    };
  }, [step, file]);

  async function createSheet() {
    if (!file) return;
    if (!hint) {
      setError("Tocca te stesso nel fotogramma.");
      return;
    }
    const current = loadAccount();
    if (!current || !canAnalyse(current)) {
      setError(`Hai usato le ${FREE_ANALYSES_PER_MONTH} analisi di questo mese. ${priceLine()}`);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    const playerId = uid("p");
    const mateId = uid("p");
    const oppId = uid("p");
    const label = account?.name?.trim() || "Giocatore toccato";
    const side = hint.x < 0.5 ? "left" : "right";
    setStep("run");
    setError("");
    const player = {
      id: playerId,
      name: label,
      sport,
      hand: "right" as const,
      side: side as "left" | "right",
      level: "intermediate" as const,
      partnerName: "",
      playStyle: sport === "padel" ? ("doubles" as const) : ("singles" as const),
      backhand: sport === "tennis" ? ("two" as const) : null,
      ownerId: state.profile?.id ?? "local",
      example: false,
    };
    upsertPlayer(player);
    upsertPlayer({ ...player, id: mateId, name: "Compagno", side: side === "left" ? "right" : "left" });
    upsertPlayer({ ...player, id: oppId, name: "Avversario", side: null });
    try {
      const analysis = await analyzeVideoElement({
        video,
        sport,
        hand: "right",
        hint,
        onProgress: setProgress,
      });
      const matchId = uid("m");
      await saveVideo(matchId, file);
      const rallies: Rally[] = [];
      const shots: Shot[] = [];
      const groups = new Map<number, typeof analysis.shots>();
      for (const draft of analysis.shots) groups.set(draft.rallyIndex, [...(groups.get(draft.rallyIndex) ?? []), draft]);
      const opponents = new Map<string, string>();
      const opponentId = (trackId: number | null) => {
        const key = trackId == null ? "unknown" : String(trackId);
        const known = opponents.get(key);
        if (known) return known;
        if (opponents.size >= 2) return [...opponents.values()][0];
        const id = opponents.size === 0 ? oppId : uid("p");
        if (opponents.size === 1) upsertPlayer({ ...player, id, name: "Secondo avversario", side: null });
        opponents.set(key, id);
        return id;
      };
      for (const [index, group] of groups) {
        const rallyId = `${matchId}-r${index + 1}`;
        group.forEach((draft) => {
          shots.push({
            id: `${matchId}-s${shots.length + 1}`,
            rallyId,
            matchId,
            playerId: draft.who === "mate" ? mateId : draft.who === "opponent" ? opponentId(draft.trackId) : playerId,
            team: draft.team,
            tImpact: draft.tImpact,
            type: draft.type,
            bodySide: draft.bodySide,
            impactX: draft.impactX,
            impactY: draft.impactY,
            landX: draft.landX,
            landY: draft.landY,
            impactHeight: draft.impactHeight,
            outcome: draft.outcome,
            errorReason: draft.errorReason,
            errorCause: draft.errorCause,
            situation: "baseline",
            confidence: draft.confidence,
            manuallyCorrected: false,
            serveNumber: draft.serveNumber,
            example: false,
            note: draft.note,
          });
        });
        const last = group[group.length - 1];
        const winnerTeam =
          last.outcome === "winner" ? last.team : last.outcome === "unforced_error" || last.outcome === "forced_error" ? (last.team === 1 ? 2 : 1) : null;
        rallies.push({
          id: rallyId,
          matchId,
          number: index + 1,
          tStart: group[0].tImpact,
          tEnd: group[group.length - 1].tImpact + 1,
          winnerTeam,
          winnerConfidence: last.confidence,
          winnerMarked: false,
          serverTeam: group[0].type === "serve" ? 1 : null,
        });
      }
      const match: Match = {
        id: matchId,
        sport,
        date: new Date().toISOString().slice(0, 10),
        place: "",
        format: kind === "training" ? "Allenamento" : sport === "padel" ? "Padel" : "Tennis",
        score: "",
        sessionKind: kind,
        opponents: "",
        partner: "",
        videoUrl: "",
        status: "ready",
        ownerId: state.profile?.id ?? "local",
        focusPlayerId: playerId,
        side,
        example: false,
        saved: true,
        source: "browser_heuristic",
        durationSec: Number.isFinite(video.duration) ? video.duration : analysis.coveredSec,
        confidenceNote: "Stima sul telefono, sul giocatore che hai indicato.",
        observation: { court: analysis.greenMean >= 0.08, ball: analysis.ballSeenRatio > 0.04, pose: false, position: false },
        unclassifiedSegments: analysis.segments,
        limitNote: "",
      };
      upsertMatch(match, rallies, shots);
      recordAnalysis(current);
      router.push(`/partita/?id=${match.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Analisi interrotta.");
      setStep("who");
    }
  }

  if (!ready) return <p className="py-10 text-mute">Apro l'analisi…</p>;
  if (!account) return <EmailSignIn />;

  const stepIndex = step === "load" ? 1 : step === "who" ? 2 : 3;

  return (
    <div className="space-y-6 py-4">
      <Steps current={stepIndex} />
      {step === "load" && (
        <section className="rise space-y-5">
          <h1 className="font-display text-4xl font-extrabold leading-none">Video</h1>
          <p className="text-sm text-mute">Tre tocchi: carica, tocca te stesso, analizza.</p>
          {account.plan === "free" && (
            <p className="text-sm text-mute">
              Partite {account.analyses.count} di {FREE_ANALYSES_PER_MONTH} questo mese. Tre tocchi, poi la scheda.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {([
              ["match", "Partita"],
              ["training", "Allenamento"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                data-testid={`tipo-${value}`}
                onClick={() => setKind(value)}
                className={`press min-h-12 rounded-2xl text-sm font-semibold ${kind === value ? "bg-lime text-ink" : "bg-white/5 text-sand"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["padel", "tennis"] as Sport[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSport(item)}
                className={`press min-h-12 rounded-2xl text-sm font-semibold ${sport === item ? "bg-lime text-ink" : "bg-white/5 text-sand"}`}
              >
                {item === "padel" ? "Padel" : "Tennis"}
              </button>
            ))}
          </div>
          <label className="press flex min-h-16 cursor-pointer items-center justify-center rounded-full bg-lime px-4 text-lg font-bold text-ink shadow-glow">
            Carica video
            <input
              data-testid="carica-video"
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(event) => {
                const next = event.target.files?.[0];
                if (!next) return;
                setFile(next);
                setHint(null);
                setError("");
                setStep("who");
              }}
            />
          </label>
        </section>
      )}

      {step === "who" && (
        <section className="rise space-y-4">
          <h1 className="font-display text-4xl font-extrabold leading-none">Tocca te</h1>
          <p className="text-sm text-mute">Tocca te stesso nel fotogramma.</p>
          <div className="relative mt-3 overflow-hidden rounded-[2rem] bg-black">
            <canvas
              data-testid="frame"
              ref={canvasRef}
              className="w-full"
              onPointerDown={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setHint({
                  x: (event.clientX - rect.left) / rect.width,
                  y: (event.clientY - rect.top) / rect.height,
                });
                setError("");
              }}
            />
            {hint && (
              <span
                className="pointer-events-none absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-lime"
                style={{ left: `${hint.x * 100}%`, top: `${hint.y * 100}%` }}
              />
            )}
          </div>
          {framing && <p className="text-sm text-sand">{framing}</p>}
          <Button data-testid="analizza" type="button" className="min-h-16 w-full text-lg" disabled={!hint} onClick={createSheet}>
            Analizza
          </Button>
          <button type="button" className="min-h-11 w-full text-sm text-mute" onClick={() => setStep("load")}>
            Indietro
          </button>
        </section>
      )}

      {step === "run" && (
        <section className="rise space-y-4">
          <h1 className="font-display text-4xl font-extrabold leading-none">Analisi</h1>
          <p className="font-display text-6xl font-extrabold text-lime">{progress}%</p>
          <div className="h-3 overflow-hidden rounded-full bg-white/10">
            <div className="h-3 rounded-full bg-lime transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-sm text-mute">Il video resta sul telefono. Il conto è una stima.</p>
        </section>
      )}

      {error && <p className="text-sm text-coral">{error}</p>}
      <video ref={videoRef} playsInline muted preload="auto" className="pointer-events-none fixed left-0 top-0 -z-10 h-32 w-32 opacity-0" />
    </div>
  );
}

function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {["Video", "Tocca te", "Analizza"].map((label, index) => {
        const number = index + 1;
        const on = number === current;
        return (
          <li key={label} className={`rounded-2xl px-2 py-3 text-center ${on ? "bg-lime text-ink" : "bg-white/5 text-mute"}`}>
            <span className="block font-display text-lg font-extrabold leading-none">{number}</span>
            <span className="mt-1 block text-[11px] font-semibold">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
