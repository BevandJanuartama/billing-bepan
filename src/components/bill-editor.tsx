"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { calcBill } from "@/lib/calc";
import { rp, tgl, uid } from "@/lib/format";
import { blankBill, friendName, useStore } from "@/lib/store";
import { debtText } from "@/lib/text";
import { ME, type Bill, type Fee, type Item, type Mode } from "@/lib/types";
import { Camera } from "./camera";
import { Chip, CopyBtn, DecInput, NumInput, Section, Seg } from "./ui";

export function BillEditor({ id }: { id: string | null }) {
  const stored = useStore((s) => (id ? s.bills.find((b) => b.id === id) : undefined));
  if (id && !stored) {
    return (
      <div className="mx-auto max-w-2xl">
        <p>Bill tidak ditemukan.</p>
        <Link href="/riwayat" className="mt-4 inline-block underline">Ke riwayat</Link>
      </div>
    );
  }
  return <Editor initial={stored} />;
}

function Editor({ initial }: { initial?: Bill }) {
  const router = useRouter();
  const { friends, links, addFriend, saveBill, removeBill } = useStore();
  const [b, setB] = useState<Bill>(() => initial ?? blankBill());
  const [newName, setNewName] = useState("");
  const set = (p: Partial<Bill>) => setB((x) => ({ ...x, ...p }));

  const result = useMemo(() => calcBill(b), [b]);
  const people = [{ id: ME, name: "Aku" }, ...friends];
  const nameOf = (pid: string) => friendName(friends, pid);

  const toggleP = (pid: string) =>
    set({
      participants: b.participants.includes(pid) ? b.participants.filter((x) => x !== pid) : [...b.participants, pid],
    });

  const addNew = () => {
    if (!newName.trim()) return;
    const fid = addFriend(newName);
    set({ participants: [...b.participants, fid] });
    setNewName("");
  };

  const setItem = (iid: string, p: Partial<Item>) =>
    set({ items: b.items.map((it) => (it.id === iid ? { ...it, ...p } : it)) });
  const addItem = () =>
    set({
      items: [
        ...b.items,
        { id: uid(), name: "", price: 0, qty: 1, shares: {} },
      ],
    });

  const fileRef = useRef<HTMLInputElement>(null);
  const [scan, setScan] = useState<{ busy: boolean; err: string; note?: { ok: boolean; t: string } }>({ busy: false, err: "" });

  const [cam, setCam] = useState(false);
  const onScan = async (file?: Blob) => {
    if (!file) return;
    const key = useStore.getState().ownerKey;
    if (!key) return setScan({ busy: false, err: "Isi kunci pemilik di menu Cadangan dulu." });
    setScan({ busy: true, err: "" });
    try {
      const { image, mime } = await shrink(file);
      const r = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json", "x-owner-key": key },
        body: JSON.stringify({ image, mime }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? `Gagal (${r.status})`);
      if (!j.items.length) throw new Error("Tidak ada item terbaca. Coba foto yang lebih dekat dan terang.");
      const next: Bill = {
        ...b,
        mode: b.mode === "manual" ? "item" : b.mode,
        title: b.title || j.title,
        items: [...b.items, ...j.items.map((i: Item) => ({ ...i, id: uid(), discount: i.discount || undefined, shares: {} }))],
        tax: { type: "nominal", value: j.tax || b.tax.value },
        service: { type: "nominal", value: j.service || b.service.value },
        discount: { type: "nominal", value: j.discount || b.discount.value },
        shipping: j.shipping || b.shipping,
      };
      setB(next);
      const got = calcBill(next).total;
      const note = !j.total
        ? undefined
        : got === j.total
          ? { ok: true, t: `Cocok dengan total struk ${rp(j.total)}.` }
          : { ok: false, t: `Total struk ${rp(j.total)}, hasil baca ${rp(got)}. Cek item dan diskon.` };
      setScan({ busy: false, err: "", note });
    } catch (e) {
      setScan({ busy: false, err: (e as Error).message });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const canSave = b.title.trim().length > 0 && b.participants.length > 0 && result.total > 0;
  const save = () => {
    if (!canSave) return;
    saveBill({ ...b, title: b.title.trim() });
    router.push("/riwayat");
  };

  const shareText = (pid: string) => {
    const s = result.shares.find((x) => x.id === pid)!;
    const l = links[pid];
    return debtText(
      nameOf(pid),
      [{ title: b.title || "Bill", date: b.date, amount: s.amount, lines: s.lines }],
      l && !l.revoked ? `${location.origin}/t/${l.token}` : undefined,
    );
  };

  const summary = (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="label">Total bill</p>
        <p className="num text-2xl font-semibold">{rp(result.total)}</p>
      </div>
      <button className="btn btn-ink" disabled={!canSave} onClick={save}>
        Simpan
      </button>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="text-sm text-muted underline underline-offset-2">← Batal</Link>
        {initial && (
          <button
            className="btn btn-quiet text-bad"
            onClick={() => {
              if (confirm(`Hapus bill "${initial.title}"? Tidak bisa dibatalkan.`)) {
                removeBill(initial.id);
                router.push("/riwayat");
              }
            }}
          >
            Hapus bill
          </button>
        )}
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{initial ? "Ubah bill" : "Bill baru"}</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14">
        <div className="min-w-0 space-y-9">
          <Section title="Bill">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm">Judul</span>
                <input className="input" value={b.title} maxLength={60} placeholder="Makan malam di…" onChange={(e) => set({ title: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm">Tanggal</span>
                <input type="date" className="input" value={b.date} onChange={(e) => set({ date: e.target.value })} />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm">Dibayar oleh</span>
                <select className="input" value={b.payerId} onChange={(e) => set({ payerId: e.target.value })}>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
            </div>
          </Section>

          <Section title="Siapa yang ikut">
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <Chip key={p.id} on={b.participants.includes(p.id)} onClick={() => toggleP(p.id)}>
                  {p.name}
                </Chip>
              ))}
            </div>
            <form
              className="mt-3 flex max-w-sm gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addNew();
              }}
            >
              <input className="input" aria-label="Teman baru" placeholder="Teman baru" maxLength={40} value={newName} onChange={(e) => setNewName(e.target.value)} />
              <button className="btn" disabled={!newName.trim()}>Tambah</button>
            </form>
          </Section>

          <Section title="Cara bagi">
            <Seg<Mode>
              label="Cara bagi"
              value={b.mode}
              onChange={(mode) => set({ mode })}
              options={[
                { value: "item", label: "Per item" },
                { value: "equal", label: "Rata" },
                { value: "manual", label: "Nominal" },
              ]}
            />
          </Section>

          {b.mode === "manual" ? (
            <Section title="Nominal tiap orang">
              <ul className="space-y-2">
                {b.participants.map((pid) => (
                  <li key={pid} className="flex items-center justify-between gap-4">
                    <span className="font-medium">{nameOf(pid)}</span>
                    <div className="w-44">
                      <NumInput label={`Nominal ${nameOf(pid)}`} value={b.manual[pid] ?? 0} onChange={(n) => set({ manual: { ...b.manual, [pid]: n } })} />
                    </div>
                  </li>
                ))}
              </ul>
              {b.participants.length === 0 && <p className="text-muted">Pilih peserta dulu.</p>}
            </Section>
          ) : (
            <>
              <Section
                title={b.mode === "equal" ? "Pesanan" : "Item"}
                aside={
                  <div className="flex flex-wrap justify-end gap-2">
                    <button className="btn" disabled={scan.busy} onClick={() => setCam(true)}>
                      {scan.busy ? "Membaca…" : "Scan struk"}
                    </button>
                    <button className="btn btn-quiet" disabled={scan.busy} onClick={() => fileRef.current?.click()}>
                      Dari galeri
                    </button>
                    <button className="btn" onClick={addItem}>Tambah item</button>
                    <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onScan(e.target.files?.[0])} />
                  </div>
                }
              >
                {scan.note && <p role="status" className={`mb-3 text-sm ${scan.note.ok ? "text-good" : "text-bad"}`}>{scan.note.t}</p>}
                {scan.err && <p role="alert" className="mb-3 text-sm text-bad">{scan.err}</p>}
                {scan.busy && <p role="status" className="mb-3 text-sm text-muted">Membaca struk, sekitar 5–15 detik.</p>}
                {b.items.length === 0 && (
                  <p className="text-muted">
                    {b.mode === "equal" ? "Cukup satu baris berisi total tagihan." : "Belum ada item."}
                  </p>
                )}
                <ul className="space-y-5">
                  {b.items.map((it, n) => (
                    <li key={it.id} className="border-b border-rule pb-5 last:border-0">
                      <div className="flex gap-2">
                        <input
                          className="input"
                          aria-label={`Nama item ${n + 1}`}
                          placeholder="Nama item"
                          value={it.name}
                          maxLength={60}
                          onChange={(e) => setItem(it.id, { name: e.target.value })}
                        />
                        <button
                          className="btn btn-quiet px-3"
                          aria-label={`Hapus item ${it.name || n + 1}`}
                          onClick={() => set({ items: b.items.filter((x) => x.id !== it.id) })}
                        >
                          Hapus
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-3">
                        <NumInput label={`Harga item ${n + 1}`} placeholder="Harga (satu baris)" value={it.price} onChange={(price) => setItem(it.id, { price })} />
                        <div className="flex items-center overflow-hidden rounded-ui border border-rule">
                          <button className="min-h-11 w-11 hover:bg-wash disabled:opacity-30" aria-label="Kurangi jumlah" disabled={it.qty <= 1} onClick={() => setItem(it.id, { qty: it.qty - 1 })}>−</button>
                          <span className="num w-8 text-center" aria-label="Jumlah">{it.qty}</span>
                          <button className="min-h-11 w-11 hover:bg-wash" aria-label="Tambah jumlah" onClick={() => setItem(it.id, { qty: it.qty + 1 })}>+</button>
                        </div>
                      </div>
                      {it.discount !== undefined ? (
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <span className="text-sm text-muted">Diskon item</span>
                          <div className="flex items-center gap-2">
                            <div className="w-36">
                              <NumInput label={`Diskon item ${n + 1}`} value={it.discount} onChange={(discount) => setItem(it.id, { discount })} />
                            </div>
                            <button className="btn btn-quiet px-3" aria-label="Hapus diskon item" onClick={() => setItem(it.id, { discount: undefined })}>Hapus</button>
                          </div>
                        </div>
                      ) : (
                        <button className="btn btn-quiet -ml-4 mt-1 min-h-9 text-sm" onClick={() => setItem(it.id, { discount: 0 })}>
                          + Diskon item
                        </button>
                      )}
                      {b.mode === "item" && (
                        <div className="mt-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {b.participants.map((pid) => {
                              const w = it.shares[pid] ?? 0;
                              return (
                                <div key={pid} className="flex items-stretch">
                                  <Chip on={w > 0} onClick={() => setItem(it.id, { shares: { ...it.shares, [pid]: w > 0 ? 0 : 1 } })}>
                                    {nameOf(pid)}
                                  </Chip>
                                  {w > 0 && (
                                    <div className="-ml-px flex items-center rounded-r-ui border border-ink">
                                      <button className="min-h-11 w-9 hover:bg-wash disabled:opacity-30" aria-label={w <= 1 ? `Batalkan ${nameOf(pid)}` : `Kurangi porsi ${nameOf(pid)}`} onClick={() => setItem(it.id, { shares: { ...it.shares, [pid]: w - 1 } })}>−</button>
                                      <span className="num w-5 text-center text-sm">{w}</span>
                                      <button className="min-h-11 w-9 hover:bg-wash" aria-label={`Tambah porsi ${nameOf(pid)}`} onClick={() => setItem(it.id, { shares: { ...it.shares, [pid]: w + 1 } })}>+</button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              className="btn btn-quiet"
                              onClick={() => setItem(it.id, { shares: Object.fromEntries(b.participants.map((p) => [p, 1])) })}
                            >
                              Semua
                            </button>
                          </div>
                          {!b.participants.some((p) => (it.shares[p] ?? 0) > 0) && (
                            <p className="mt-2 text-sm text-bad">Pilih siapa yang ikut makan item ini. Kalau dibiarkan, dibagi ke semua orang.</p>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title="Biaya tambahan">
                <div className="space-y-4">
                  <FeeRow label="Pajak" fee={b.tax} onChange={(tax) => set({ tax })} />
                  <FeeRow label="Service" fee={b.service} onChange={(service) => set({ service })} />
                  <FeeRow label="Diskon" fee={b.discount} onChange={(discount) => set({ discount })} />
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-medium">Ongkir</span>
                    <div className="w-44">
                      <NumInput label="Ongkir" value={b.shipping} onChange={(shipping) => set({ shipping })} />
                    </div>
                  </div>
                </div>
              </Section>
            </>
          )}
        </div>

        <aside className="min-w-0 lg:sticky lg:top-10 lg:self-start">
          <Section title="Hasil per orang">
            {result.shares.length === 0 ? (
              <p className="text-muted">Pilih peserta untuk melihat hasil.</p>
            ) : (
              <ul>
                {result.shares.map((s) => (
                  <li key={s.id} className="border-b border-rule py-3 first:pt-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-medium">
                        {nameOf(s.id)}
                        {b.payerId === s.id && <span className="ml-2 text-xs font-normal text-muted">membayar</span>}
                      </span>
                      <span className="num font-semibold">{rp(s.amount)}</span>
                    </div>
                    {s.lines.length > 0 && (
                      <details className="mt-1 text-sm">
                        <summary className="min-h-8 cursor-pointer text-muted">Rincian</summary>
                        <dl className="space-y-0.5 pb-1">
                          {s.lines.map((l, i) => (
                            <div key={i} className="flex justify-between gap-3">
                              <dt className="min-w-0 truncate text-muted">{l.label || "(tanpa nama)"}</dt>
                              <dd className="num shrink-0">{rp(l.amount)}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    )}
                    {s.id !== ME && b.payerId === ME && s.amount > 0 && (
                      <CopyBtn className="btn-quiet -ml-4 min-h-9 text-sm" label="Salin teks tagihan" text={() => shareText(s.id)} />
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">
              {tgl(b.date)} · jumlah semua bagian {rp(result.shares.reduce((a, s) => a + s.amount, 0))}
            </p>
            <div className="mt-5 hidden border-t border-ink pt-4 lg:block">{summary}</div>
          </Section>
        </aside>
      </div>

      {cam && (
        <Camera
          onClose={() => setCam(false)}
          onShot={(blob) => {
            setCam(false);
            onScan(blob);
          }}
        />
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-ink bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {summary}
        {!canSave && (
          <p className="mt-1 text-xs text-muted">
            {!b.title.trim() ? "Isi judul bill." : b.participants.length === 0 ? "Pilih peserta." : "Total masih nol."}
          </p>
        )}
      </div>
    </div>
  );
}

function FeeRow({ label, fee, onChange }: { label: string; fee: Fee; onChange: (f: Fee) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <div className="w-28">
          {fee.type === "pct" ? (
            <DecInput key="pct" label={`${label} persen`} value={fee.value} onChange={(value) => onChange({ ...fee, value })} />
          ) : (
            <NumInput key="nom" label={`${label} rupiah`} value={fee.value} onChange={(value) => onChange({ ...fee, value })} />
          )}
        </div>
        <Seg<Fee["type"]>
          label={`${label} satuan`}
          value={fee.type}
          onChange={(type) => onChange({ type, value: 0 })}
          options={[
            { value: "pct", label: "%" },
            { value: "nominal", label: "Rp" },
          ]}
        />
      </div>
    </div>
  );
}

/** Perkecil foto ke maks 1600px (JPEG) supaya cepat terkirim dan muat di batas server. */
async function shrink(file: Blob): Promise<{ image: string; mime: string }> {
  if (!file.size) throw new Error("Foto kosong. Tunggu kamera siap, lalu ambil lagi.");
  const src = await decode(file);
  if (src === null) {
    // browser tak bisa membaca (mis. HEIC di Chrome): kirim berkas asli, Gemini yang membaca
    const mime = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test((file as File).name ?? "") ? "image/heic" : file.type;
    if (!/^image\/(heic|heif|jpeg|png|webp)$/.test(mime) || file.size > 2_800_000) {
      throw new Error("Foto tidak bisa dibaca atau terlalu besar. Coba lewat tombol Scan struk.");
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { image: btoa(bin), mime };
  }
  const w = "naturalWidth" in src ? src.naturalWidth : src.width;
  const h = "naturalHeight" in src ? src.naturalHeight : src.height;
  const k = Math.min(1, 1600 / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return { image: c.toDataURL("image/jpeg", 0.85).split(",")[1], mime: "image/jpeg" };
}

async function decode(file: Blob): Promise<ImageBitmap | HTMLImageElement | null> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // cadangan: elemen <img> (Safari bisa membaca HEIC dari iPhone)
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      return null;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  }
}
