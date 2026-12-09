import type { Metadata } from "next";
import { db } from "@/lib/server";
import { rp, tgl } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Utang kamu",
  robots: { index: false, follow: false },
};

type Line = { label: string; amount: number };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const s = db();

  const { data: link } = await s
    .from("share_links")
    .select("friend_id,name,revoked")
    .eq("token", token)
    .maybeSingle();

  if (!link || link.revoked) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <h1 className="text-2xl font-semibold">Tautan tidak berlaku</h1>
        <p className="mt-3 text-muted">Minta tautan baru ke yang menagih.</p>
      </main>
    );
  }

  const { data: bills } = await s
    .from("share_bills")
    .select("bill_id,title,bill_date,amount,lines")
    .eq("friend_id", link.friend_id)
    .eq("paid", false)
    .order("bill_date", { ascending: false });

  const rows = bills ?? [];
  const total = rows.reduce((a, b) => a + b.amount, 0);

  return (
    <main className="mx-auto max-w-xl px-5 py-10 sm:py-16">
      <p className="text-sm text-muted">Halo, {link.name}</p>
      <h1 className="mt-1 text-sm font-medium uppercase tracking-wider text-muted">Belum dibayar</h1>
      <p className="num mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">{rp(total)}</p>

      {rows.length === 0 ? (
        <p className="mt-10 border-t border-rule pt-6 text-muted">Tidak ada utang. Semua sudah lunas.</p>
      ) : (
        <ul className="mt-10 border-t border-ink">
          {rows.map((b) => (
            <li key={b.bill_id} className="border-b border-rule py-5">
              <div className="flex items-baseline justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.title}</p>
                  <p className="text-sm text-muted">{tgl(b.bill_date)}</p>
                </div>
                <p className="num shrink-0 font-semibold">{rp(b.amount)}</p>
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                {(b.lines as Line[]).map((l, i) => (
                  <div key={i} className="flex justify-between gap-4">
                    <dt className="text-muted">{l.label}</dt>
                    <dd className="num">{rp(l.amount)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-10 text-xs text-muted">Halaman ini hanya untuk dibaca. Status lunas diubah oleh yang menagih.</p>
    </main>
  );
}
