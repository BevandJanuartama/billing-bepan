"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { calcBill, friendBalance } from "@/lib/calc";
import { rp, tgl } from "@/lib/format";
import { useStore } from "@/lib/store";
import { debtText } from "@/lib/text";
import { ME } from "@/lib/types";
import { CopyBtn, copy, Section } from "@/components/ui";
import { useState } from "react";

export default function Detail() {
  const { id } = useParams<{ id: string }>();
  const { friends, bills, links, ownerKey, setPaid, makeLink, revokeLink } = useStore();
  const [copied, setCopied] = useState(false);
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
  const link = links[id];
  const live = link && !link.revoked ? link : null;
  const url = live ? `${location.origin}/t/${live.token}` : undefined;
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
              <CopyBtn
                className="btn-ink"
                label="Salin teks WhatsApp"
                text={() =>
                  debtText(
                    f.name,
                    unpaidOwes.map((e) => ({ title: e.b.title, date: e.b.date, amount: e.amount, lines: e.lines })),
                    url,
                  )
                }
              />
            </div>
          </Section>
        )}

        <Section title="Tautan teman">
          {!ownerKey && (
            <p className="mb-3 text-sm text-bad">
              Kunci pemilik belum diisi, jadi tautan belum aktif.{" "}
              <Link href="/pengaturan" className="underline">Isi di Cadangan</Link>
            </p>
          )}
          {live ? (
            <div className="space-y-3">
              <input readOnly aria-label="Tautan" value={url} className="input num text-sm" onFocus={(e) => e.currentTarget.select()} />
              <div className="flex flex-wrap gap-2">
                <button
                  className="btn"
                  onClick={async () => {
                    if (await copy(url!)) { setCopied(true); setTimeout(() => setCopied(false), 1800); }
                  }}
                >
                  {copied ? "Tersalin" : "Salin tautan"}
                </button>
                <button
                  className="btn"
                  onClick={() => confirm("Tautan lama berhenti berlaku. Buat yang baru?") && makeLink(id)}
                >
                  Buat ulang
                </button>
                <button className="btn btn-quiet" onClick={() => confirm("Cabut tautan ini?") && revokeLink(id)}>
                  Cabut
                </button>
              </div>
              <p className="text-sm text-muted">{f.name} hanya bisa melihat utang yang belum lunas, tanpa bisa mengubah apa pun.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <button className="btn" onClick={() => makeLink(id)}>
                {link?.revoked ? "Buat tautan baru" : "Buat tautan"}
              </button>
              {link?.revoked && <p className="text-sm text-muted">Tautan sebelumnya sudah dicabut.</p>}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
