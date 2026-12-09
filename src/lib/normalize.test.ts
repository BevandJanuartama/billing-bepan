import { describe, expect, it } from "vitest";
import { fromRows, toRows } from "./normalize";
import { calcBill } from "./calc";
import type { Bill } from "./types";

const bill: Bill = {
  id: "b1",
  title: "Sushi",
  date: "2026-12-09",
  payerId: "me",
  mode: "item",
  participants: ["me", "a"],
  items: [
    { id: "i1", name: "Salmon", price: 60000, discount: 5000, qty: 1, shares: { me: 1, a: 2 } },
    { id: "i2", name: "Teh", price: 10000, qty: 2, shares: { a: 1 } },
  ],
  tax: { type: "pct", value: 10 },
  service: { type: "pct", value: 0 },
  discount: { type: "nominal", value: 0 },
  shipping: 0,
  manual: {},
  paid: { a: "2026-12-10" },
};

describe("normalize", () => {
  it("menyimpan tanggal, total, item, dan siapa makan item itu", () => {
    const r = toRows({ friends: [{ id: "a", name: "Rani" }], bills: [bill] });
    const b = r.bills[0];
    expect(b.date).toBe("2026-12-09");
    expect(b.total).toBe(calcBill(bill).total);
    expect(b.items[0].shares).toEqual([
      { person_id: "me", weight: 1 },
      { person_id: "a", weight: 2 },
    ]);
    expect(b.participants.reduce((a, p) => a + p.amount, 0)).toBe(b.total);
  });

  it("bolak-balik tanpa kehilangan data", () => {
    const state = { friends: [{ id: "a", name: "Rani" }], bills: [bill] };
    const back = fromRows(JSON.parse(JSON.stringify(toRows(state))));
    expect(back.bills[0]).toEqual({ ...bill, items: bill.items.map((i) => ({ ...i, discount: i.discount || undefined })) });
    expect(calcBill(back.bills[0])).toEqual(calcBill(bill));
  });
});
