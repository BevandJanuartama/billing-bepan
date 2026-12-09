"use client";

import { useRef, useState } from "react";
import { tgl } from "@/lib/format";
import { useStore } from "@/lib/store";
import { reconcile, resolve, useCloud } from "@/lib/cloud";
import { Section } from "@/components/ui";

export default function Pengaturan() {
  const { exportJson, importJson, lastExport, ownerKey, setOwnerKey, bills, friends } = useStore();
  const cloud = useCloud();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [key, setKey] = useState(ownerKey);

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
          Semua teman, bill, dan tautan ikut tersimpan di Supabase, jadi bisa dibuka dari HP dan laptop. Aktif setelah
          kunci pemilik diisi.
        </p>
        <p role="status" className={`mt-3 text-sm ${cloud.state === "error" || cloud.state === "conflict" ? "text-bad" : "text-muted"}`}>
          {!ownerKey && "Belum aktif."}
          {ownerKey && cloud.state === "syncing" && "Menyinkronkan…"}
          {ownerKey && cloud.state === "ok" && "Tersimpan di server."}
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
        {ownerKey && cloud.state !== "conflict" && (
          <button className="btn mt-3" onClick={() => reconcile()}>Sinkronkan sekarang</button>
        )}
      </Section>

      <Section title="Kunci pemilik">
        <p className="text-sm text-muted">
          Kunci ini membuktikan hanya kamu yang boleh menyimpan data ke server dan memakai scan struk. Nilainya ada di
          <span className="num"> OWNER_KEY</span> pada pengaturan server.
        </p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setOwnerKey(key);
            setTimeout(reconcile, 0);
          }}
        >
          <input
            className="input num"
            type="password"
            aria-label="Kunci pemilik"
            autoComplete="off"
            placeholder="Kunci pemilik"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <button className="btn">Simpan</button>
        </form>
      </Section>
    </div>
  );
}
