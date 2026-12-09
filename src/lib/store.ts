"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { uid, token, today } from "./format";
import { ME, type Bill, type Friend, type ShareLink } from "./types";

type State = {
  friends: Friend[];
  bills: Bill[];
  links: Record<string, ShareLink>;
  ownerKey: string;
  lastExport: string | null;

  addFriend: (name: string) => string;
  renameFriend: (id: string, name: string) => void;
  removeFriend: (id: string) => void;

  saveBill: (b: Bill) => void;
  removeBill: (id: string) => void;
  setPaid: (billId: string, participantId: string, paid: boolean) => void;

  makeLink: (friendId: string) => void;
  revokeLink: (friendId: string) => void;
  setOwnerKey: (k: string) => void;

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
    (set, get) => ({
      friends: [],
      bills: [],
      links: {},
      ownerKey: "",
      lastExport: null,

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
          const { [id]: _, ...links } = s.links;
          return { friends: s.friends.filter((f) => f.id !== id), links };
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

      makeLink: (fid) => set((s) => ({ links: { ...s.links, [fid]: { token: token(), revoked: false } } })),
      revokeLink: (fid) =>
        set((s) => (s.links[fid] ? { links: { ...s.links, [fid]: { ...s.links[fid], revoked: true } } } : s)),
      setOwnerKey: (k) => set({ ownerKey: k.trim() }),

      exportJson: () => {
        const { friends, bills, links } = get();
        set({ lastExport: new Date().toISOString() });
        return JSON.stringify({ app: "split-bill-pribadi", v: 1, friends, bills, links }, null, 2);
      },
      importJson: (raw) => {
        const d = JSON.parse(raw);
        if (d?.app !== "split-bill-pribadi" || !Array.isArray(d.friends) || !Array.isArray(d.bills)) {
          throw new Error("Berkas bukan cadangan Split Bill Pribadi.");
        }
        set({ friends: d.friends, bills: d.bills, links: d.links ?? {} });
      },
    }),
    {
      name: "split-bill-pribadi",
      version: 1,
      skipHydration: true,
      partialize: (s) => ({
        friends: s.friends,
        bills: s.bills,
        links: s.links,
        ownerKey: s.ownerKey,
        lastExport: s.lastExport,
      }),
    },
  ),
);

export const friendName = (friends: Friend[], id: string) =>
  id === ME ? "Aku" : (friends.find((f) => f.id === id)?.name ?? "(dihapus)");
