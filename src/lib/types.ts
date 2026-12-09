export const ME = "me";

export type Friend = { id: string; name: string };

export type Fee = { type: "pct" | "nominal"; value: number };

export type Item = {
  id: string;
  name: string;
  price: number; // harga per baris, rupiah bulat
  discount?: number; // potongan khusus item ini, rupiah bulat
  qty: number;
  shares: Record<string, number>; // friendId -> bobot
};

export type Mode = "equal" | "item" | "manual";

export type Bill = {
  id: string;
  title: string;
  date: string; // yyyy-mm-dd
  payerId: string; // ME atau id teman
  mode: Mode;
  participants: string[]; // termasuk ME bila ikut
  items: Item[];
  tax: Fee;
  service: Fee;
  discount: Fee;
  shipping: number;
  manual: Record<string, number>;
  paid: Record<string, string>; // participantId -> tanggal lunas
};

export type Share = { id: string; amount: number; lines: { label: string; amount: number }[] };

export type BillResult = {
  total: number;
  shares: Share[];
  unallocated: number; // hanya relevan untuk mode manual
  feeAmounts: { tax: number; service: number; discount: number; shipping: number };
};

export type ShareLink = { token: string; revoked: boolean };
