import { describe, expect, it } from "vitest";
import { allocate, calcBill, friendBalance } from "./calc";
import type { Bill } from "./types";

const base: Bill = {
  id: "b",
  title: "t",
  date: "2026-12-09",
  payerId: "me",
  mode: "item",
  participants: ["me", "a", "b"],
  items: [],
  tax: { type: "pct", value: 0 },
  service: { type: "pct", value: 0 },
  discount: { type: "nominal", value: 0 },
  shipping: 0,
  manual: {},
  paid: {},
};
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("allocate", () => {
  it("jumlahnya selalu sama dengan total", () => {
    for (const total of [0, 1, 7, 100, 10001, 99999, 1234567]) {
      for (const w of [[1, 1, 1], [1, 2, 3], [5, 3], [1], [7, 11, 13, 17]]) {
        expect(sum(allocate(total, w))).toBe(total);
      }
    }
  });
  it("sisa ke pecahan terbesar", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(10, [1, 2])).toEqual([3, 7]);
  });
  it("bobot nol semua dibagi rata", () => {
    expect(allocate(10, [0, 0])).toEqual([5, 5]);
  });
});

describe("calcBill", () => {
  it("mode rata membagi total termasuk sisa", () => {
    const r = calcBill({
      ...base,
      mode: "equal",
      items: [{ id: "1", name: "Makan", price: 100000, qty: 1, shares: {} }],
    });
    expect(r.total).toBe(100000);
    expect(r.shares.map((s) => s.amount)).toEqual([33334, 33333, 33333]);
  });

  it("per item dengan pajak dan service proporsional", () => {
    const r = calcBill({
      ...base,
      items: [
        { id: "1", name: "Nasi", price: 60000, qty: 1, shares: { me: 1 } },
        { id: "2", name: "Teh", price: 40000, qty: 2, shares: { a: 1, b: 1 } },
      ],
      tax: { type: "pct", value: 10 },
      service: { type: "pct", value: 5 },
    });
    expect(r.total).toBe(115000);
    expect(sum(r.shares.map((s) => s.amount))).toBe(r.total);
    expect(r.shares[0].amount).toBe(69000);
    expect(r.shares[1].amount).toBe(23000);
  });

  it("diskon dan ongkir tetap menjaga total", () => {
    const r = calcBill({
      ...base,
      items: [
        { id: "1", name: "A", price: 33333, qty: 1, shares: { me: 1, a: 1, b: 1 } },
        { id: "2", name: "B", price: 12345, qty: 1, shares: { a: 1 } },
      ],
      discount: { type: "pct", value: 15 },
      shipping: 7000,
      tax: { type: "pct", value: 11 },
    });
    expect(sum(r.shares.map((s) => s.amount))).toBe(r.total);
  });

  it("diskon per item mengurangi harga item sebelum pajak", () => {
    const r = calcBill({
      ...base,
      items: [
        { id: "1", name: "A", price: 50000, discount: 10000, qty: 1, shares: { me: 1 } },
        { id: "2", name: "B", price: 60000, qty: 1, shares: { a: 1 } },
      ],
      tax: { type: "pct", value: 10 },
    });
    expect(r.total).toBe(110000);
    expect(r.shares.map((s) => s.amount)).toEqual([44000, 66000, 0]);
  });

  it("bobot porsi tidak sama", () => {
    const r = calcBill({
      ...base,
      items: [{ id: "1", name: "Pizza", price: 90000, qty: 1, shares: { me: 1, a: 2 } }],
    });
    expect(r.shares.map((s) => s.amount)).toEqual([30000, 60000, 0]);
  });

  it("item tanpa peserta dibagi ke semua", () => {
    const r = calcBill({
      ...base,
      items: [{ id: "1", name: "X", price: 100, qty: 1, shares: {} }],
    });
    expect(sum(r.shares.map((s) => s.amount))).toBe(100);
  });

  it("mode manual: total = jumlah nominal", () => {
    const r = calcBill({ ...base, mode: "manual", manual: { me: 10000, a: 25000, b: 5000 } });
    expect(r.total).toBe(40000);
  });
});

describe("friendBalance", () => {
  const bill = (o: Partial<Bill>): Bill => ({
    ...base,
    mode: "manual",
    manual: { me: 10000, a: 20000, b: 30000 },
    ...o,
  });
  it("hanya menghitung yang belum lunas", () => {
    const bills = [bill({ id: "1" }), bill({ id: "2", paid: { a: "2026-12-10" } })];
    expect(friendBalance(bills, "a")).toBe(20000);
  });
  it("dikurangi bagianku di bill yang dibayar teman", () => {
    const bills = [bill({ id: "1" }), bill({ id: "2", payerId: "a" })];
    expect(friendBalance(bills, "a")).toBe(20000 - 10000);
  });
});
