"use client";

import { useRef, useState } from "react";
import { tgl } from "@/lib/format";
import { useStore } from "@/lib/store";
import { reconcile, resolve, useCloud } from "@/lib/cloud";
import { Section } from "@/components/ui";
import jsQR from "jsqr";
import { validateQris } from "@/lib/qris";

export default function Pengaturan() {
  const { exportJson, importJson, lastExport, bills, friends, qris, setQris } = useStore();
  const cloud = useCloud();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const qrFile = useRef<HTMLInputElement>(null);
  const [qMsg, setQMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const qCheck = qris ? validateQris(qris) : null;

  const saveQris = (raw: string) => {
    const v = validateQris(raw);
    if (!v.ok) return setQMsg({ ok: false, t: v.reason });
    setQris(raw);
    setQMsg({ ok: true, t: `Tersimpan${v.merchant ? `: ${v.merchant}` : ""}.` });
  };

  const readQrImage = async (f?: File) => {
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      const g = c.getContext("2d")!;
      g.drawImage(bmp, 0, 0, c.width, c.height);
      const img = g.getImageData(0, 0, c.width, c.height);
      const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "attemptBoth" });
      if (!hit) return setQMsg({ ok: false, t: "Kode QR tidak terbaca. Pakai gambar QRIS yang lebih jelas." });
      saveQris(hit.data);
    } catch {
      setQMsg({ ok: false, t: "Gambar tidak bisa dibuka." });
    } finally {
      if (qrFile.current) qrFile.current.value = "";
    }
  };

  const download = () => {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `split-bill-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      if (!confirm("Data di perangkat ini akan diganti isi berkas. Lanjut?")) return;
      importJson(await f.text());
      setMsg({ ok: true, t: "Data berhasil diimpor." });
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message || "Berkas tidak bisa dibaca." });
    } finally {
      if (file.current) file.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <h1 className="text-3xl font-semibold tracking-tight">Cadangan</h1>

      <Section title="Data di perangkat ini">
        <p className="text-muted">
          {friends.length} teman, {bills.length} bill. Semua tersimpan di browser ini; kalau cache terhapus, data hilang.
        </p>
        <p className="mt-1 text-sm text-muted">
          {lastExport ? `Terakhir diekspor ${tgl(lastExport.slice(0, 10))}.` : "Belum pernah diekspor."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-ink" onClick={download}>Ekspor JSON</button>
          <button className="btn" onClick={() => file.current?.click()}>Impor JSON</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        {msg && (
          <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-good" : "text-bad"}`}>{msg.t}</p>
        )}
      </Section>

      <Section title="Simpan di server">
        <p className="text-sm text-muted">
          Semua teman dan bill tersimpan di Supabase, jadi bisa dibuka dari HP dan laptop.
        </p>
        <p role="status" className={`mt-3 text-sm ${cloud.state === "error" || cloud.state === "conflict" ? "text-bad" : "text-muted"}`}>
          {cloud.state === "syncing" && "Menyinkronkan…"}
          {cloud.state === "ok" && "Tersimpan di server."}
          {(cloud.state === "error" || cloud.state === "conflict") && cloud.msg}
        </p>
        {cloud.state === "conflict" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-ink" onClick={() => confirm("Data di perangkat ini diganti data server. Lanjut?") && resolve("server")}>
              Pakai data server
            </button>
            <button className="btn" onClick={() => confirm("Data di server ditimpa data perangkat ini. Lanjut?") && resolve("local")}>
              Timpa server
            </button>
          </div>
        )}
        {cloud.state !== "conflict" && (
          <button className="btn mt-3" onClick={() => reconcile()}>Sinkronkan sekarang</button>
        )}
      </Section>

      <Section title="QRIS untuk menagih">
        <p className="text-sm text-muted">
          Unggah gambar QRIS statis milikmu (dari aplikasi bank atau e-wallet). Aplikasi mengisi nominal tiap tagihan
          ke kode itu, jadi teman cukup scan. Disimpan hanya di perangkat ini.
        </p>
        {qCheck?.ok && (
          <p className="mt-3 text-sm">
            QRIS aktif{qCheck.merchant ? `: ` : ""}
            <span className="font-medium">{qCheck.merchant}</span>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn" onClick={() => qrFile.current?.click()}>
            {qris ? "Ganti gambar QRIS" : "Unggah gambar QRIS"}
          </button>
          {qris && (
            <button className="btn btn-quiet" onClick={() => { setQris(""); setQMsg(null); }}>
              Hapus
            </button>
          )}
          <input ref={qrFile} type="file" accept="image/*" hidden onChange={(e) => readQrImage(e.target.files?.[0])} />
        </div>
        {qMsg && <p role="status" className={`mt-3 text-sm ${qMsg.ok ? "text-good" : "text-bad"}`}>{qMsg.t}</p>}
      </Section>

      <Section title="Akun">
        <button
          className="btn"
          onClick={async () => {
            await fetch("/api/logout", { method: "POST" });
            location.replace("/login");
          }}
        >
          Keluar
        </button>
      </Section>
    </div>
  );
}
