import { evaluateAccuracy, formatAccuracyTable, reachesTwoPercent } from "../src/lib/accuracy";

const rows = evaluateAccuracy();
console.log(formatAccuracyTable(rows));
console.log("");
for (const row of rows) {
  const mark = reachesTwoPercent(row) ? "entro ±2% sul set sintetico" : "sopra ±2% sul set sintetico";
  console.log(`${row.metric}: ${mark}. ${row.note}`);
}
console.log("");
console.log("Il set è sintetico. Questi numeri non misurano un video reale.");
