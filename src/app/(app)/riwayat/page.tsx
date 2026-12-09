"use client";

import Link from "next/link";
import { useState } from "react";
import { calcBill } from "@/lib/calc";
import { rp, tgl } from "@/lib/format";
import { friendName, useStore } from "@/lib/store";
import { ME } from "@/lib/types";
import { Seg } from "@/components/ui";

type F = "all" | "open" | "done";

export default function Riwayat() {
  const { bills, friends } = useStore();
  const [f, setF] = useState<F>("all");

  const rows = [...bills]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((b) => {
      const owing = b.participants.filter((p) => p !== b.payerId);
      const open = owing.filter((p) => !b.paid[p]).length;
      return { b, open, total: calcBill(b).total };
    })
    .filter((r) => (f === "all" ? true : f === "open" ? r.open > 0 : r.open === 0));

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Riwayat</h1>
      <div className="mt-5">
        <Seg<F>
          label="Filter"
          value={f}
          onChange={setF}
          options={[
            { value: "all", label: "Semua" },
            { value: "open", label: "Belum lunas" },
            { value: "done", label: "Lunas" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <p className="py-10 text-muted">{bills.length === 0 ? "Belum ada bill." : "Tidak ada bill di filter ini."}</p>
      ) : (
        <ul className="mt-6 border-t border-ink">
          {rows.map(({ b, open, total }) => (
            <li key={b.id} className="border-b border-rule">
              <Link href={`/bill/${b.id}`} className="flex min-h-16 items-center justify-between gap-4 py-3 hover:bg-wash/60">
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.title}</p>
                  <p className="text-sm text-muted">
                    {tgl(b.date)} · dibayar {b.payerId === ME ? "aku" : friendName(friends, b.payerId)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="num font-semibold">{rp(total)}</p>
                  <p className={`text-xs ${open ? "text-bad" : "text-good"}`}>{open ? `${open} belum lunas` : "lunas"}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
