"use client";

import Link from "next/link";
import { friendBalance } from "@/lib/calc";
import { rp } from "@/lib/format";
import { useStore } from "@/lib/store";

const DAY = 86_400_000;

export default function Utang() {
  const { friends, bills, lastExport } = useStore();

  const rows = friends
    .map((f) => ({ f, bal: friendBalance(bills, f.id) }))
    .filter((r) => r.bal !== 0)
    .sort((a, b) => Math.abs(b.bal) - Math.abs(a.bal));
  const owed = rows.filter((r) => r.bal > 0).reduce((a, r) => a + r.bal, 0);
  const iOwe = rows.filter((r) => r.bal < 0).reduce((a, r) => a - r.bal, 0);

  const stale = bills.length > 0 && (!lastExport || Date.now() - new Date(lastExport).getTime() > 30 * DAY);

  return (
    <div className="mx-auto max-w-2xl">
      <p className="label">Belum kembali ke aku</p>
      <p className="num mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">{rp(owed)}</p>
      {iOwe > 0 && (
        <p className="mt-2 text-sm text-muted">
          Aku masih berutang <span className="num text-bad">{rp(iOwe)}</span>
        </p>
      )}

      {stale && (
        <p className="mt-6 border-l-2 border-bad pl-3 text-sm">
          {lastExport ? "Cadangan terakhir lebih dari 30 hari lalu." : "Data belum pernah dicadangkan."}{" "}
          <Link href="/pengaturan" className="font-medium underline underline-offset-2">
            Ekspor sekarang
          </Link>
        </p>
      )}

      <div className="mt-10 flex items-end justify-between border-b border-ink pb-2">
        <h2 className="label">Per teman</h2>
        <Link href="/bill/baru" className="btn btn-ink">
          Bill baru
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="py-10 text-muted">
          {bills.length === 0
            ? "Belum ada bill. Catat patungan pertama dengan tombol di atas."
            : "Semua utang sudah lunas."}
        </p>
      ) : (
        <ul>
          {rows.map(({ f, bal }) => (
            <li key={f.id} className="border-b border-rule">
              <Link href={`/utang/${f.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3 hover:bg-wash/60">
                <span className="truncate text-lg font-medium">{f.name}</span>
                <span className="text-right">
                  <span className={`num block font-semibold ${bal > 0 ? "text-good" : "text-bad"}`}>{rp(Math.abs(bal))}</span>
                  <span className="block text-xs text-muted">{bal > 0 ? "berutang padaku" : "aku berutang"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
