import { NextResponse } from "next/server";
import { db, ownerOk } from "@/lib/server";

type Payload = {
  links: {
    friendId: string;
    name: string;
    token: string;
    revoked: boolean;
    bills: {
      billId: string;
      title: string;
      date: string;
      amount: number;
      paid: boolean;
      lines: { label: string; amount: number }[];
    }[];
  }[];
};

const bad = (m: string, status = 400) => NextResponse.json({ error: m }, { status });

export async function POST(req: Request) {
  if (!ownerOk(req.headers.get("x-owner-key"))) return bad("Kunci pemilik salah.", 401);

  let body: Payload;
  try {
    body = await req.json();
  } catch {
    return bad("Body bukan JSON.");
  }
  if (!Array.isArray(body?.links) || body.links.length > 200) return bad("Format salah.");
  for (const l of body.links) {
    if (typeof l.friendId !== "string" || typeof l.token !== "string" || l.token.length < 24) {
      return bad("Token tautan terlalu pendek.");
    }
  }

  const s = db();
  for (const l of body.links) {
    const up = await s
      .from("share_links")
      .upsert(
        { friend_id: l.friendId, name: l.name, token: l.token, revoked: l.revoked, updated_at: new Date().toISOString() },
        { onConflict: "friend_id" },
      );
    if (up.error) return bad(up.error.message, 500);

    const del = await s.from("share_bills").delete().eq("friend_id", l.friendId);
    if (del.error) return bad(del.error.message, 500);

    if (!l.revoked && l.bills.length) {
      const ins = await s.from("share_bills").insert(
        l.bills.map((b) => ({
          friend_id: l.friendId,
          bill_id: b.billId,
          title: b.title,
          bill_date: b.date,
          amount: b.amount,
          paid: b.paid,
          lines: b.lines,
        })),
      );
      if (ins.error) return bad(ins.error.message, 500);
    }
  }
  return NextResponse.json({ ok: true });
}
