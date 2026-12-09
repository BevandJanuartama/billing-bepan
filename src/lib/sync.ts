"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { calcBill } from "./calc";
import { useStore } from "./store";
import { ME } from "./types";

type S = { state: "idle" | "syncing" | "ok" | "error"; msg: string };
export const useSyncStatus = create<S>(() => ({ state: "idle", msg: "" }));

function payload() {
  const { friends, bills, links } = useStore.getState();
  return {
    links: friends
      .filter((f) => links[f.id])
      .map((f) => ({
        friendId: f.id,
        name: f.name,
        token: links[f.id].token,
        revoked: links[f.id].revoked,
        bills: bills
          .filter((b) => b.payerId === ME && b.participants.includes(f.id))
          .map((b) => {
            const s = calcBill(b).shares.find((x) => x.id === f.id);
            return {
              billId: b.id,
              title: b.title,
              date: b.date,
              amount: s?.amount ?? 0,
              paid: !!b.paid[f.id],
              lines: s?.lines ?? [],
            };
          }),
      })),
  };
}

export async function syncNow() {
  const { ownerKey, links } = useStore.getState();
  if (!ownerKey || Object.keys(links).length === 0) {
    useSyncStatus.setState({ state: "idle", msg: "" });
    return;
  }
  useSyncStatus.setState({ state: "syncing", msg: "" });
  try {
    const r = await fetch("/api/sync", {
      method: "POST",
      headers: { "content-type": "application/json", "x-owner-key": ownerKey },
      body: JSON.stringify(payload()),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `Gagal (${r.status})`);
    useSyncStatus.setState({ state: "ok", msg: "" });
  } catch (e) {
    useSyncStatus.setState({
      state: "error",
      msg: navigator.onLine ? (e as Error).message : "Sedang offline. Akan dicoba lagi.",
    });
  }
}

/** Dorong data tautan teman ke server setiap kali data berubah. */
export function useAutoSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setTimeout>;
    const kick = () => {
      clearTimeout(t);
      t = setTimeout(syncNow, 1200);
    };
    kick();
    const unsub = useStore.subscribe(kick);
    window.addEventListener("online", kick);
    return () => {
      clearTimeout(t);
      unsub();
      window.removeEventListener("online", kick);
    };
  }, [enabled]);
}
