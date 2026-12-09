"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { useCloudSync } from "@/lib/cloud";

const NAV = [
  { href: "/", label: "Utang" },
  { href: "/bill/baru", label: "Bill baru" },
  { href: "/riwayat", label: "Riwayat" },
  { href: "/teman", label: "Teman" },
  { href: "/pengaturan", label: "Cadangan" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.resolve(useStore.persist.rehydrate()).then(() => setReady(true));
  }, []);
  useCloudSync(ready);

  const editing = path.startsWith("/bill/");
  const active = (href: string) => (href === "/" ? path === "/" || path.startsWith("/utang") : path.startsWith(href));

  return (
    <div className="lg:grid lg:grid-cols-[14rem_1fr]">
      <aside className="hidden lg:block">
        <div className="sticky top-0 flex h-dvh flex-col border-r border-rule px-5 py-8">
          <p className="text-lg font-semibold tracking-tight">Split Bill</p>
          <nav aria-label="Utama" className="mt-8 flex flex-col gap-1">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className={`flex min-h-11 items-center rounded-ui px-3 text-sm font-medium ${
                  active(n.href) ? "bg-ink text-paper" : "hover:bg-wash"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>

      <main className={`min-w-0 px-4 pt-6 sm:px-8 lg:px-12 lg:pt-10 ${editing ? "pb-32 lg:pb-12" : "pb-24 lg:pb-12"}`}>
        {ready ? children : <p className="text-muted">Memuat…</p>}
      </main>

      {!editing && (
        <nav
          aria-label="Utama"
          className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-ink bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`flex min-h-14 items-center justify-center px-1 text-center text-[13px] font-medium leading-tight ${
                active(n.href) ? "bg-ink text-paper" : "text-muted"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
