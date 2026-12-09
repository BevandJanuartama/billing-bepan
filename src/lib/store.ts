"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid, today } from "./format";
import { ME, type Bill, type Friend } from "./types";

type State = {
  friends: Friend[];
  bills: Bill[];
  qris: string; // QRIS statis milik pemilik (hanya di perangkat ini)
  lastExport: string | null;
  rev: string | null; // versi server terakhir yang diketahui perangkat ini
  dirty: boolean; // ada perubahan lokal yang belum terkirim

  replaceAll: (d: { friends: Friend[]; bills: Bill[] }, rev: string | null) => void;
  markSynced: (rev: string, stillDirty: boolean) => void;

  addFriend: (name: string) => string;
  renameFriend: (id: string, name: string) => void;
  removeFriend: (id: string) => void;

  saveBill: (b: Bill) => void;
  removeBill: (id: string) => void;
  setPaid: (billId: string, participantId: string, paid: boolean) => void;

  setQris: (q: string) => void;

  exportJson: () => string;
  importJson: (raw: string) => void;
};

export const blankBill = (): Bill => ({
  id: uid(),
  title: "",
  date: today(),
  payerId: ME,
  mode: "item",
  participants: [ME],
  items: [],
  tax: { type: "pct", value: 0 },
  service: { type: "pct", value: 0 },
  discount: { type: "nominal", value: 0 },
  shipping: 0,
  manual: {},
  paid: {},
});

export const useStore = create<State>()(
  persist(
    (rawSet, get) => {
      // setiap perubahan data (bukan kunci/ekspor) menandai "belum terkirim ke server"
      const set: typeof rawSet = (p) =>
        rawSet((s) => ({ ...(typeof p === "function" ? p(s) : p), dirty: true }));
      return {
      friends: [],
      bills: [],
      qris: "",
      lastExport: null,
      rev: null,
      dirty: false,

      replaceAll: (d, rev) => rawSet({ friends: d.friends, bills: d.bills, rev, dirty: false }),
      markSynced: (rev, stillDirty) => rawSet({ rev, dirty: stillDirty }),

      addFriend: (name) => {
        const id = uid();
        set((s) => ({ friends: [...s.friends, { id, name: name.trim() }] }));
        return id;
      },
      renameFriend: (id, name) =>
        set((s) => ({ friends: s.friends.map((f) => (f.id === id ? { ...f, name: name.trim() } : f)) })),
      removeFriend: (id) =>
        set((s) => {
          const used = s.bills.some((b) => b.participants.includes(id) || b.payerId === id);
          if (used) return s; // UI sudah menolak; jaga saldo tetap utuh
          return { friends: s.friends.filter((f) => f.id !== id) };
        }),

      saveBill: (b) =>
        set((s) => {
          const has = s.bills.some((x) => x.id === b.id);
          return { bills: has ? s.bills.map((x) => (x.id === b.id ? b : x)) : [b, ...s.bills] };
        }),
      removeBill: (id) => set((s) => ({ bills: s.bills.filter((b) => b.id !== id) })),
      setPaid: (billId, pid, paid) =>
        set((s) => ({
          bills: s.bills.map((b) => {
            if (b.id !== billId) return b;
            const p = { ...b.paid };
            if (paid) p[pid] = today();
            else delete p[pid];
            return { ...b, paid: p };
          }),
        })),

      setQris: (q) => rawSet({ qris: q.trim() }),

      exportJson: () => {
        const { friends, bills } = get();
        rawSet({ lastExport: new Date().toISOString() });
        return JSON.stringify({ app: "split-bill-pribadi", v: 1, friends, bills }, null, 2);
      },
      importJson: (raw) => {
        const d = JSON.parse(raw);
        if (d?.app !== "split-bill-pribadi" || !Array.isArray(d.friends) || !Array.isArray(d.bills)) {
          throw new Error("Berkas bukan cadangan Split Bill Pribadi.");
        }
        set({ friends: d.friends, bills: d.bills });
      },
    };
    },
    {
      name: "split-bill-pribadi",
      version: 1,
      skipHydration: true,
      partialize: (s) => ({
        friends: s.friends,
        bills: s.bills,
        qris: s.qris,
        lastExport: s.lastExport,
        rev: s.rev,
        dirty: s.dirty,
      }),
    },
  ),
);

export const friendName = (friends: Friend[], id: string) =>
  id === ME ? "Aku" : (friends.find((f) => f.id === id)?.name ?? "(dihapus)");
