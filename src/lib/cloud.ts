"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { useStore } from "./store";

type S = { state: "idle" | "syncing" | "ok" | "error" | "conflict"; msg: string };
export const useCloud = create<S>(() => ({ state: "idle", msg: "" }));
const set = (state: S["state"], msg = "") => useCloud.setState({ state, msg });

const snap = () => {
  const { friends, bills } = useStore.getState();
  return { friends, bills };
};
const isEmpty = () => {
  const s = useStore.getState();
  return s.friends.length === 0 && s.bills.length === 0;
};

async function call(method: "GET" | "PUT", body?: object) {
  const r = await fetch("/api/state", {
    method,
    headers: { "content-type": "application/json", "x-owner-key": useStore.getState().ownerKey },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok, j };
}

let busy = false;

export async function pull() {
  const r = await call("GET");
  if (!r.ok) throw new Error(r.j.error ?? `Gagal (${r.status})`);
  if (r.j.data) useStore.getState().replaceAll(r.j.data, r.j.rev);
  return r.j as { data: unknown; rev: string | null };
}

export async function push(force = false) {
  const before = snap();
  const r = await call("PUT", { data: before, baseRev: useStore.getState().rev, force });
  if (r.status === 409) {
    set("conflict", r.j.error ?? "Konflik data.");
    return false;
  }
  if (!r.ok) throw new Error(r.j.error ?? `Gagal (${r.status})`);
  const now = snap();
  const changed = now.friends !== before.friends || now.bills !== before.bills;
  useStore.getState().markSynced(r.j.rev, changed);
  return true;
}

/** Cocokkan data perangkat ini dengan server: tarik, dorong, atau tandai konflik. */
export async function reconcile() {
  const st = useStore.getState();
  if (!st.ownerKey || busy) return;
  busy = true;
  set("syncing");
  try {
    const r = await call("GET");
    if (!r.ok) throw new Error(r.j.error ?? `Gagal (${r.status})`);
    const { data, rev } = r.j as { data: unknown; rev: string | null };

    if (!data) {
      if (!isEmpty()) await push(true);
    } else if (rev === st.rev) {
      if (st.dirty) await push();
    } else if (isEmpty() || !st.dirty) {
      useStore.getState().replaceAll(data as never, rev);
    } else {
      return set("conflict", "Data di server dan di perangkat ini sama-sama berubah.");
    }
    set("ok");
  } catch (e) {
    set("error", navigator.onLine ? (e as Error).message : "Sedang offline. Akan dicoba lagi.");
  } finally {
    busy = false;
    // ada perubahan yang masuk saat mengirim
    if (useStore.getState().dirty && useCloud.getState().state === "ok") setTimeout(reconcile, 800);
  }
}

export async function resolve(choice: "server" | "local") {
  busy = true;
  set("syncing");
  try {
    if (choice === "server") await pull();
    else await push(true);
    set("ok");
  } catch (e) {
    set("error", (e as Error).message);
  } finally {
    busy = false;
  }
}

/** Sinkron saat dibuka, saat kembali online, dan setiap data berubah. */
export function useCloudSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setTimeout>;
    const kick = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const s = useStore.getState();
        if (!s.ownerKey || useCloud.getState().state === "conflict") return;
        if (s.dirty) reconcile();
      }, 1200);
    };
    reconcile();
    const unsub = useStore.subscribe(kick);
    const online = () => reconcile();
    window.addEventListener("online", online);
    return () => {
      clearTimeout(t);
      unsub();
      window.removeEventListener("online", online);
    };
  }, [enabled]);
}
