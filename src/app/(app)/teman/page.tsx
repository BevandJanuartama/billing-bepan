"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";

export default function Teman() {
  const { friends, bills, addFriend, renameFriend, removeFriend } = useStore();
  const [name, setName] = useState("");

  const add = () => {
    if (!name.trim()) return;
    addFriend(name);
    setName("");
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Teman</h1>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          className="input"
          aria-label="Nama teman"
          placeholder="Nama teman"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn btn-ink" disabled={!name.trim()}>Tambah</button>
      </form>

      {friends.length === 0 ? (
        <p className="py-10 text-muted">Belum ada teman. Nama yang ditambah di sini bisa dipilih ulang di setiap bill.</p>
      ) : (
        <ul className="mt-6 border-t border-ink">
          {friends.map((f) => {
            const used = bills.filter((b) => b.participants.includes(f.id) || b.payerId === f.id).length;
            return (
              <li key={f.id} className="flex items-center gap-3 border-b border-rule py-2">
                <input
                  className="input border-transparent px-2 font-medium hover:border-rule"
                  aria-label={`Nama ${f.name}`}
                  defaultValue={f.name}
                  maxLength={40}
                  onBlur={(e) => (e.target.value.trim() ? renameFriend(f.id, e.target.value) : (e.target.value = f.name))}
                />
                {used > 0 ? (
                  <span className="shrink-0 text-xs text-muted">{used} bill</span>
                ) : (
                  <button
                    className="btn btn-quiet shrink-0"
                    aria-label={`Hapus ${f.name}`}
                    onClick={() => removeFriend(f.id)}
                  >
                    Hapus
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {friends.some((f) => bills.some((b) => b.participants.includes(f.id) || b.payerId === f.id)) && (
        <p className="mt-4 text-sm text-muted">Teman yang sudah ada di bill tidak bisa dihapus; hapus bill-nya dulu.</p>
      )}
    </div>
  );
}
