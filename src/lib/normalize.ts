import { calcBill } from "./calc";
import { ME, type Bill, type Friend, type Mode } from "./types";

type Fee = { type: "pct" | "nominal"; value: number };

/** Bentuk baris yang dikirim ke fungsi SQL save_state. */
export type Rows = {
  friends: { id: string; name: string }[];
  bills: {
    id: string;
    title: string;
    date: string;
    payer_id: string;
    mode: Mode;
    tax_type: Fee["type"];
    tax_value: number;
    service_type: Fee["type"];
    service_value: number;
    discount_type: Fee["type"];
    discount_value: number;
    shipping: number;
    total: number;
    participants: { person_id: string; amount: number; paid_at: string | null }[];
    items: {
      id: string;
      name: string;
      price: number;
      discount: number;
      qty: number;
      shares: { person_id: string; weight: number }[];
    }[];
  }[];
};

export function toRows(state: { friends: Friend[]; bills: Bill[] }): Rows {
  return {
    friends: state.friends.map((f) => ({ id: f.id, name: f.name })),
    bills: state.bills.map((b) => {
      const r = calcBill(b);
      return {
        id: b.id,
        title: b.title,
        date: b.date,
        payer_id: b.payerId,
        mode: b.mode,
        tax_type: b.tax.type,
        tax_value: b.tax.value,
        service_type: b.service.type,
        service_value: b.service.value,
        discount_type: b.discount.type,
        discount_value: b.discount.value,
        shipping: Math.round(b.shipping || 0),
        total: r.total,
        participants: r.shares.map((s) => ({
          person_id: s.id,
          amount: s.amount,
          paid_at: b.paid[s.id] ?? null,
        })),
        items:
          b.mode === "manual"
            ? []
            : b.items.map((it) => ({
                id: it.id,
                name: it.name,
                price: it.price,
                discount: it.discount ?? 0,
                qty: it.qty,
                shares: b.participants
                  .filter((p) => (it.shares[p] ?? 0) > 0)
                  .map((p) => ({ person_id: p, weight: it.shares[p] })),
              })),
      };
    }),
  };
}

export function fromRows(rows: Rows): { friends: Friend[]; bills: Bill[] } {
  return {
    friends: rows.friends.map((f) => ({ id: f.id, name: f.name })),
    bills: rows.bills.map((b) => ({
      id: b.id,
      title: b.title,
      date: String(b.date).slice(0, 10),
      payerId: b.payer_id || ME,
      mode: b.mode,
      participants: b.participants.map((p) => p.person_id),
      items: b.items.map((it) => ({
        id: it.id,
        name: it.name,
        price: it.price,
        discount: it.discount || undefined,
        qty: it.qty,
        shares: Object.fromEntries(it.shares.map((s) => [s.person_id, s.weight])),
      })),
      tax: { type: b.tax_type, value: Number(b.tax_value) },
      service: { type: b.service_type, value: Number(b.service_value) },
      discount: { type: b.discount_type, value: Number(b.discount_value) },
      shipping: b.shipping,
      manual: b.mode === "manual" ? Object.fromEntries(b.participants.map((p) => [p.person_id, p.amount])) : {},
      paid: Object.fromEntries(b.participants.filter((p) => p.paid_at).map((p) => [p.person_id, String(p.paid_at).slice(0, 10)])),
    })),
  };
}
