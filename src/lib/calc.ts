import { type Bill, type BillResult, type Fee, type Share } from "./types";

/**
 * Bagi `total` rupiah menurut bobot. Hasil dibulatkan ke bawah, sisa rupiah
 * dibagikan satu per satu ke bobot dengan sisa pecahan terbesar.
 * Jumlah hasil selalu sama persis dengan `total`.
 */
export function allocate(total: number, weights: number[]): number[] {
  const n = weights.length;
  if (n === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const W = sum > 0 ? sum : n;

  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const base = w.map((x) => Math.floor((abs * x) / W));
  const rem = w.map((x) => (abs * x) % W); // sisa pecahan (satuan 1/W)
  let left = abs - base.reduce((a, b) => a + b, 0);

  const order = rem.map((r, i) => i).sort((a, b) => rem[b] - rem[a] || a - b);
  for (let k = 0; left > 0; k = (k + 1) % n) {
    base[order[k]] += 1;
    left -= 1;
  }
  return base.map((x) => x * sign);
}

export const netPrice = (it: { price: number; discount?: number }) =>
  Math.max(0, it.price - Math.max(0, it.discount ?? 0));

export function feeAmount(fee: Fee, base: number): number {
  if (!fee || !(fee.value > 0)) return 0;
  return fee.type === "pct" ? Math.round((base * fee.value) / 100) : Math.round(fee.value);
}

export function calcBill(bill: Bill): BillResult {
  const people = bill.participants;
  const zero = { tax: 0, service: 0, discount: 0, shipping: 0 };
  if (people.length === 0) return { total: 0, shares: [], unallocated: 0, feeAmounts: zero };

  if (bill.mode === "manual") {
    const shares: Share[] = people.map((id) => ({
      id,
      amount: Math.max(0, Math.round(bill.manual[id] ?? 0)),
      lines: [],
    }));
    const total = shares.reduce((a, s) => a + s.amount, 0);
    return { total, shares, unallocated: 0, feeAmounts: zero };
  }

  const subtotal = bill.items.reduce((a, it) => a + netPrice(it), 0);
  const tax = feeAmount(bill.tax, subtotal);
  const service = feeAmount(bill.service, subtotal);
  const discount = Math.min(feeAmount(bill.discount, subtotal), subtotal + tax + service);
  const shipping = Math.max(0, Math.round(bill.shipping || 0));
  const total = subtotal + tax + service + shipping - discount;
  const feeAmounts = { tax, service, discount, shipping };

  if (bill.mode === "equal") {
    const parts = allocate(total, people.map(() => 1));
    return {
      total,
      unallocated: 0,
      feeAmounts,
      shares: people.map((id, i) => ({ id, amount: parts[i], lines: [] })),
    };
  }

  // per item: tiap item dibagi menurut bobot peserta item itu
  const sub: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]));
  const lines: Record<string, { label: string; amount: number }[]> = Object.fromEntries(
    people.map((p) => [p, []]),
  );
  for (const it of bill.items) {
    const who = people.filter((p) => (it.shares[p] ?? 0) > 0);
    // item tanpa peserta dibagi ke semua orang agar total tetap cocok
    const eaters = who.length ? who : people;
    const ws = eaters.map((p) => (who.length ? it.shares[p] : 1));
    const parts = allocate(netPrice(it), ws);
    eaters.forEach((p, i) => {
      sub[p] += parts[i];
      lines[p].push({ label: it.qty > 1 ? `${it.name} ×${it.qty}` : it.name, amount: parts[i] });
    });
  }

  const subs = people.map((p) => sub[p]);
  const taxP = allocate(tax, subs);
  const svcP = allocate(service, subs);
  const shipP = allocate(shipping, subs);
  const discP = allocate(discount, subs);

  const shares: Share[] = people.map((id, i) => {
    const l = [...lines[id]];
    if (taxP[i]) l.push({ label: "Pajak", amount: taxP[i] });
    if (svcP[i]) l.push({ label: "Service", amount: svcP[i] });
    if (shipP[i]) l.push({ label: "Ongkir", amount: shipP[i] });
    if (discP[i]) l.push({ label: "Diskon", amount: -discP[i] });
    return { id, amount: subs[i] + taxP[i] + svcP[i] + shipP[i] - discP[i], lines: l };
  });
  return { total, shares, unallocated: 0, feeAmounts };
}

/** Saldo bersih satu teman: positif = teman berutang ke saya. */
export function friendBalance(bills: Bill[], friendId: string): number {
  let bal = 0;
  for (const b of bills) {
    const { shares } = calcBill(b);
    if (b.payerId === "me" && b.participants.includes(friendId)) {
      if (!b.paid[friendId]) bal += shares.find((s) => s.id === friendId)?.amount ?? 0;
    } else if (b.payerId === friendId && b.participants.includes("me")) {
      if (!b.paid["me"]) bal -= shares.find((s) => s.id === "me")?.amount ?? 0;
    }
  }
  return bal;
}
