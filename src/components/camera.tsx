"use client";

import { useEffect, useRef, useState } from "react";

export function Camera({ onShot, onClose }: { onShot: (b: Blob) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let dead = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr("Kamera tidak tersedia di browser ini. Halaman harus dibuka lewat HTTPS atau localhost.");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (dead) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current!;
        v.srcObject = s;
        v.play().then(() => setReady(true));
      })
      .catch((e: DOMException) =>
        setErr(
          e.name === "NotAllowedError"
            ? "Izin kamera ditolak. Izinkan kamera di pengaturan browser, lalu coba lagi."
            : e.name === "NotFoundError"
              ? "Kamera tidak ditemukan di perangkat ini."
              : "Kamera tidak bisa dibuka.",
        ),
      );
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      dead = true;
      stream?.getTracks().forEach((t) => t.stop());
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const shoot = () => {
    const v = video.current!;
    if (!v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => b && onShot(b), "image/jpeg", 0.9);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Kamera scan struk" className="fixed inset-0 z-50 flex flex-col bg-ink text-paper">
      <div className="relative min-h-0 flex-1">
        <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-contain" />
        {err && (
          <p role="alert" className="absolute inset-0 grid place-items-center p-8 text-center">
            {err}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
        <button className="btn border-paper text-paper hover:bg-white/10" onClick={onClose}>
          Batal
        </button>
        <button
          className="btn border-paper bg-paper text-ink hover:bg-white"
          disabled={!ready}
          onClick={shoot}
        >
          Ambil foto
        </button>
      </div>
    </div>
  );
}
