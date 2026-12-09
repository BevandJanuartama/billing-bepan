"use client";

import QRCode from "qrcode";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rp } from "@/lib/format";
import { withAmount } from "@/lib/qris";
import { useStore } from "@/lib/store";

export function QrisDialog({
  amount,
  title,
  onClose,
}: {
  amount: number;
  title: string;
  onClose: () => void;
}) {
  const qris = useStore((s) => s.qris);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  useEffect(() => {
    if (!qris || !canvas.current) return;
    try {
      QRCode.toCanvas(canvas.current, withAmount(qris, amount), { width: 320, margin: 2, errorCorrectionLevel: "M" });
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [qris, amount]);

  const download = () => {
    const a = document.createElement("a");
    a.href = canvas.current!.toDataURL("image/png");
    a.download = `qris-${amount}.png`;
    a.click();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="QRIS tagihan" className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-4" onClick={onClose}>
      <div className="w-full max-w-sm bg-paper p-5" onClick={(e) => e.stopPropagation()}>
        <p className="label">QRIS tagihan</p>
        <p className="mt-1 truncate text-sm text-muted">{title}</p>
        <p className="num mt-1 text-3xl font-semibold">{rp(amount)}</p>

        {!qris ? (
          <p className="mt-6 text-sm">
            QRIS kamu belum disimpan.{" "}
            <Link href="/pengaturan" className="font-medium underline underline-offset-2">Unggah di Cadangan</Link>
          </p>
        ) : err ? (
          <p role="alert" className="mt-6 text-sm text-bad">{err}</p>
        ) : (
          <canvas ref={canvas} className="mx-auto mt-4 block h-auto w-full max-w-[320px] border border-rule bg-white" />
        )}

        <div className="mt-5 flex gap-2">
          <button className="btn flex-1" onClick={onClose}>Tutup</button>
          {qris && !err && <button className="btn btn-ink flex-1" onClick={download}>Unduh gambar</button>}
        </div>
        <p className="mt-3 text-xs text-muted">
          Teman membayar lewat aplikasi bank atau e-wallet. Pembayaran tidak terdeteksi otomatis; tandai lunas sendiri.
        </p>
      </div>
    </div>
  );
}
