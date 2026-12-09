import { num, rp, tgl } from "./format";

export type DebtEntry = {
  title: string;
  date: string;
  amount: number;
  lines: { label: string; amount: number }[];
};

export function debtText(name: string, entries: DebtEntry[], url?: string): string {
  const out: string[] = [`Halo ${name}, ini tagihan patungan yang belum dibayar:`, ""];
  for (const e of entries) {
    out.push(`${e.title} (${tgl(e.date)})`);
    for (const l of e.lines) out.push(`  ${l.label}  ${l.amount < 0 ? "-" : ""}${num(Math.abs(l.amount))}`);
    out.push(`  Bagianmu: ${rp(e.amount)}`, "");
  }
  const total = entries.reduce((a, e) => a + e.amount, 0);
  out.push(`Total: ${rp(total)}`);
  if (url) out.push("", `Rincian terbaru: ${url}`);
  return out.join("\n");
}
