import { describe, expect, it } from "vitest";
import { evaluateAccuracy, formatAccuracyTable, reachesTwoPercent } from "./accuracy";

describe("accuracy harness", () => {
  const rows = evaluateAccuracy();

  it("prints the measured table and stays on synthetic data", () => {
    expect(rows.every((row) => row.source === "synthetic")).toBe(true);
    const table = formatAccuracyTable(rows);
    console.log(`\n${table}\n`);
    expect(table).toContain("Colpi");
    expect(rows.find((row) => row.metric === "Colpi")?.matches).toBe(20);
  });

  it("does not get worse after the pipeline change", () => {
    for (const row of rows) {
      expect(row.pctAfter).toBeLessThanOrEqual(row.pctBefore + 1e-9);
      expect(row.maeAfter).toBeLessThanOrEqual(row.maeBefore + 1e-9);
    }
  });

  it("names which synthetic metrics land inside ±2%", () => {
    const hit = rows.filter(reachesTwoPercent).map((row) => row.metric);
    const miss = rows.filter((row) => !reachesTwoPercent(row)).map((row) => row.metric);
    expect(hit.length + miss.length).toBe(rows.length);
    expect(hit).toContain("Palla dentro o fuori");
    expect(hit).toContain("Di chi è il colpo");
    expect(hit).toContain("Vincenti automatici");
    expect(hit).toContain("Errori gratuiti");
    expect(hit).toContain("Errori forzati");
    expect(hit).toContain("Chi chiude il punto");
    expect(hit).toContain("Vincenti, regola Premier");
    expect(hit).toContain("Gratuiti, regola Premier");
    expect(hit).toContain("Forzati, regola Premier");
    expect(hit).toContain("Vetro dopo il rimbalzo");
    expect(hit).toContain("Allenamento, % dentro");
  });
});
