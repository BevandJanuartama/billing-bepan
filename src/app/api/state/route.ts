import { NextResponse } from "next/server";
import { db, ownerOk } from "@/lib/server";

const ID = "main";
const err = (m: string, s: number, extra?: object) => NextResponse.json({ error: m, ...extra }, { status: s });

export async function GET(req: Request) {
  if (!ownerOk(req.headers.get("x-owner-key"))) return err("Kunci pemilik salah.", 401);
  const { data, error } = await db().from("app_state").select("data,updated_at").eq("id", ID).maybeSingle();
  if (error) return err(error.message, 500);
  return NextResponse.json({ data: data?.data ?? null, rev: data?.updated_at ?? null });
}

export async function PUT(req: Request) {
  if (!ownerOk(req.headers.get("x-owner-key"))) return err("Kunci pemilik salah.", 401);

  let body: { data?: { friends?: unknown[]; bills?: unknown[] }; baseRev?: string | null; force?: boolean };
  try {
    body = await req.json();
  } catch {
    return err("Body bukan JSON.", 400);
  }
  const d = body.data;
  if (!d || !Array.isArray(d.friends) || !Array.isArray(d.bills)) {
    return err("Format data salah.", 400);
  }
  if (JSON.stringify(d).length > 4_000_000) return err("Data terlalu besar.", 413);

  const s = db();
  const cur = await s.from("app_state").select("updated_at,data").eq("id", ID).maybeSingle();
  if (cur.error) return err(cur.error.message, 500);

  if (cur.data && !body.force) {
    if (cur.data.updated_at !== body.baseRev) {
      return err("Data di server lebih baru dari perangkat ini.", 409, { rev: cur.data.updated_at });
    }
    // jaga-jaga: jangan timpa data berisi dengan data kosong
    const old = cur.data.data as { friends?: unknown[]; bills?: unknown[] };
    if (!d.friends.length && !d.bills.length && (old.friends?.length || old.bills?.length)) {
      return err("Menolak menimpa data berisi dengan data kosong.", 409, { rev: cur.data.updated_at });
    }
  }

  const now = new Date().toISOString();
  const up = await s.from("app_state").upsert({ id: ID, data: d, updated_at: now }, { onConflict: "id" });
  if (up.error) return err(up.error.message, 500);
  const back = await s.from("app_state").select("updated_at").eq("id", ID).single();
  return NextResponse.json({ rev: back.data?.updated_at ?? now });
}
