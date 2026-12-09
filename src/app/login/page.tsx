"use client";

import { useRef, useState } from "react";

export default function Login() {
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const submit = async (c: string) => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c }),
    }).catch(() => null);
    if (r?.ok) {
      location.replace("/");
      return;
    }
    setBusy(false);
    setCode("");
    setErr(r ? "Kode salah." : "Tidak bisa terhubung. Coba lagi.");
    input.current?.focus();
  };

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-6">
      <p className="text-lg font-semibold tracking-tight">Split Bill</p>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Masukkan kode</h1>
      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (code && !busy) submit(code);
        }}
      >
        <input
          ref={input}
          autoFocus
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="Kode"
          maxLength={12}
          className="input num h-14 text-center text-2xl tracking-[0.5em]"
          value={code}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "");
            setCode(v);
            if (v.length === 4 && !busy) submit(v);
          }}
        />
        <button className="btn btn-ink mt-3 w-full" disabled={!code || busy}>
          {busy ? "Memeriksa…" : "Masuk"}
        </button>
        <p role="alert" className="mt-3 min-h-6 text-sm text-bad">{err}</p>
      </form>
    </main>
  );
}
