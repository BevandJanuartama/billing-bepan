"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { calcBill, friendBalance } from "@/lib/calc";
import { rp, tgl } from "@/lib/format";
import { useStore } from "@/lib/store";
import { debtText } from "@/lib/text";
import { ME } from "@/lib/types";
import { CopyBtn, Section } from "@/components/ui";
import { QrisDialog } from "@/components/qris-dialog";
import { useState } from "react";

export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const { friends, bills, setPaid } = useStore();
  const [qr, setQr] = useState<{ amount: number; title: string } | null>(null);
  const f = friends.find((x) => x.id === id);

  if (!f) {
    return (
      <div className="mx-auto max-w-2xl">
        <p>Teman tidak ditemukan.</p>
        <Link href="/" className="mt-4 inline-block underline">Kembali</Link>
      </div>
    );
  }

  const entries = bills
    .map((b) => {
      const { shares } = calcBill(b);
      if (b.payerId === ME && b.participants.includes(id)) {
        const s = shares.find((x) => x.id === id);
        return { b, dir: "owes" as const, key: id, amount: s?.amount ?? 0, lines: s?.lines ?? [] };
      }
      if (b.payerId === id && b.participants.includes(ME)) {
        const s = shares.find((x) => x.id === ME);
        return { b, dir: "iowe" as const, key: ME, amount: s?.amount ?? 0, lines: s?.lines ?? [] };
      }
      return null;
    })
    .filter((e): e is NonNullable<typeof e> => !!e)
    .sort((a, b) => Number(!!a.b.paid[a.key]) - Number(!!b.b.paid[b.key]) || b.b.date.localeCompare(a.b.date));

  const bal = friendBalance(bills, id);
  const unpaidOwes = entries.filter((e) => e.dir === "owes" && !e.b.paid[e.key]);

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/" className="text-sm text-muted underline underline-offset-2">← Utang</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{f.name}</h1>
      <p className={`num mt-1 text-4xl font-semibold ${bal > 0 ? "text-good" : bal < 0 ? "text-bad" : ""}`}>{rp(Math.abs(bal))}</p>
      <p className="text-sm text-muted">{bal > 0 ? "berutang padaku" : bal < 0 ? "aku berutang" : "lunas"}</p>

      <div className="mt-8 space-y-8">
        <Section title="Bill">
          {entries.length === 0 ? (
            <p className="text-muted">Belum ada bill dengan {f.name}.</p>
          ) : (
            <ul>
              {entries.map(({ b, dir, key, amount }) => {
                const paid = b.paid[key];
                return (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule py-3 first:pt-0">
                    <div className="min-w-0">
                      <Link href={`/bill/${b.id}`} className="block truncate font-medium underline-offset-2 hover:underline">{b.title}</Link>
                      <p className="text-sm text-muted">
                        {tgl(b.date)} · {dir === "owes" ? "dia berutang" : "aku berutang"}
                        {paid && ` · lunas ${tgl(paid)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`num font-semibold ${paid ? "text-muted line-through" : ""}`}>{rp(amount)}</span>
                      {!paid && dir === "owes" && amount > 0 && (
                        <button className="btn" onClick={() => setQr({ amount, title: b.title })}>QRIS</button>
                      )}
                      <button
                        className={`btn ${paid ? "btn-quiet" : ""}`}
                        onClick={() => setPaid(b.id, key, !paid)}
                      >
                        {paid ? "Batalkan" : "Lunas"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        {unpaidOwes.length > 0 && (
          <Section title="Tagih">
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-ink"
                onClick={() =>
                  setQr({ amount: unpaidOwes.reduce((a, e) => a + e.amount, 0), title: `Semua utang ${f.name}` })
                }
              >
                QRIS total
              </button>
              <CopyBtn
                label="Salin teks WhatsApp"
                text={() =>
                  debtText(
                    f.name,
                    unpaidOwes.map((e) => ({ title: e.b.title, date: e.b.date, amount: e.amount, lines: e.lines })),
                  )
                }
              />
            </div>
          </Section>
        )}

      </div>
      {qr && <QrisDialog amount={qr.amount} title={qr.title} onClose={() => setQr(null)} />}
    </div>
  );
}
