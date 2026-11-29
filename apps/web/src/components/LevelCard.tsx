"use client";

import { useEffect, useRef } from "react";
import { formatLevel, type LevelView } from "@/lib/level";
import { Button } from "./ui";

export function LevelCard({
  view,
  premium,
  name,
}: {
  view: LevelView;
  premium: boolean;
  name: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = 720;
    canvas.height = 900;
    ctx.fillStyle = "#07110e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#d6ff3f";
    ctx.font = "700 28px sans-serif";
    ctx.fillText("Livello Fondocampo", 48, 90);
    ctx.fillStyle = "#f6f3ea";
    ctx.font = "800 64px sans-serif";
    ctx.fillText(name || "Giocatore", 48, 180);
    ctx.fillStyle = "#d6ff3f";
    ctx.font = "800 72px sans-serif";
    ctx.fillText(premium ? formatLevel(view.exact) : view.label, 48, 290);
    ctx.fillStyle = "#9aa89f";
    ctx.font = "400 24px sans-serif";
    ctx.fillText(premium ? "Valore della curva" : "Fascia, piano Gratis", 48, 340);
    if (premium && view.steps.length) {
      const left = 48;
      const right = 672;
      const top = 420;
      const bottom = 760;
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      ctx.strokeRect(left, top, right - left, bottom - top);
      const values = view.steps.map((step) => step.exact);
      const min = Math.min(1, ...values);
      const max = Math.max(7, ...values);
      ctx.beginPath();
      ctx.strokeStyle = "#d6ff3f";
      ctx.lineWidth = 4;
      values.forEach((value, index) => {
        const x = left + (values.length === 1 ? 0.5 : index / (values.length - 1)) * (right - left);
        const y = bottom - ((value - min) / (max - min || 1)) * (bottom - top);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }, [view, premium, name]);

  async function share() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    const file = new File([blob], "livello-fondocampo.png", { type: "image/png" });
    const text = premium ? `Livello Fondocampo ${formatLevel(view.exact)}` : `Livello Fondocampo ${view.label}`;
    if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({ files: [file], text, title: "Livello Fondocampo" });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-3" data-testid="livello">
      <h2 className="font-display text-2xl font-extrabold leading-none">Livello</h2>
      <p className="font-display text-4xl font-extrabold text-lime">{premium ? formatLevel(view.exact) : view.label}</p>
      <canvas ref={canvasRef} className="w-full rounded-3xl" />
      <Button type="button" className="w-full" onClick={share}>
        Invia su WhatsApp
      </Button>
      <p className="text-xs text-mute">Immagine. Se WhatsApp non si apre, il telefono scarica il file e lo puoi allegare.</p>
      {premium ? (
        <ol className="space-y-2">
          {view.steps.map((step) => (
            <li key={step.matchId} className="surface px-3 py-3 text-sm">
              <span className="font-semibold text-sand">{step.date}</span>
              <span className="ml-2 text-lime">{step.delta > 0 ? "+" : ""}{formatLevel(step.delta)}</span>
              <p className="mt-1 text-mute">{step.reason}</p>
              {step.clipIds.length > 0 && (
                <p className="mt-1 text-xs text-sand">{step.clipIds.length} clip collegate a questo passaggio.</p>
              )}
            </li>
          ))}
          {view.steps.length === 0 && <li className="text-sm text-mute">Nessuna scheda ancora. Il livello parte da 4.</li>}
        </ol>
      ) : (
        <p className="text-sm text-mute">La curva partita per partita e il motivo di ogni variazione sono nel piano Premium.</p>
      )}
    </section>
  );
}
