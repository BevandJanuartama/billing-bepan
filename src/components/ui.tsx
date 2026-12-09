"use client";

import { useState } from "react";
import { num, parseDec, parseNum } from "@/lib/format";

export function NumInput({
  value,
  onChange,
  label,
  placeholder = "0",
  className = "",
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      autoComplete="off"
      className={`input num text-right ${className}`}
      value={value ? num(value) : ""}
      placeholder={placeholder}
      onChange={(e) => onChange(parseNum(e.target.value))}
    />
  );
}

export function DecInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
}) {
  const [s, setS] = useState(value ? String(value).replace(".", ",") : "");
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      autoComplete="off"
      className="input num text-right"
      value={s}
      placeholder="0"
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, "");
        setS(t);
        onChange(parseDec(t));
      }}
    />
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex w-full overflow-hidden rounded-ui border border-ink sm:w-auto">
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 px-4 text-sm font-medium sm:flex-none ${i ? "border-l border-ink" : ""} ${
            value === o.value ? "bg-ink text-paper" : "hover:bg-wash"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-ui border px-3.5 text-sm font-medium ${
        on ? "border-ink bg-ink text-paper" : "border-rule hover:border-ink"
      }`}
    >
      {children}
    </button>
  );
}

export function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border-t border-ink pt-3">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="label">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}

export function CopyBtn({ text, label, className = "" }: { text: () => string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn ${className}`}
      onClick={async () => {
        if (await copy(text())) {
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        }
      }}
    >
      <span aria-live="polite">{done ? "Tersalin" : label}</span>
    </button>
  );
}
