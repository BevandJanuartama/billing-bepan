import { NextResponse } from "next/server";
import { db } from "@/lib/server";
import { authed } from "@/lib/session";
import { fromRows, toRows, type Rows } from "@/lib/normalize";
import type { Bill, Friend } from "@/lib/types";

const err = (m: string, s: number, extra?: object) => NextResponse.json({ error: m, ...extra }, { status: s });

export async function GET(req: Request) {
  if (!(await authed(req.headers.get("cookie")))) return err("Belum login.", 401);
  const { data, error } = await db().rpc("load_state");
  if (error) return err(error.message, 500);
  const rows = data as Rows & { rev: string | null };
  if (!rows.rev) return NextResponse.json({ data: null, rev: null });
  return NextResponse.json({ data: fromRows(rows), rev: rows.rev });
}

export async function PUT(req: Request) {
  if (!(await authed(req.headers.get("cookie")))) return err("Belum login.", 401);

  let body: { data?: { friends?: Friend[]; bills?: Bill[] }; baseRev?: string | null; force?: boolean };
  try {
    body = await req.json();
  } catch {
    return err("Body bukan JSON.", 400);
  }
  const d = body.data;
  if (!d || !Array.isArray(d.friends) || !Array.isArray(d.bills)) return err("Format data salah.", 400);
  if (JSON.stringify(d).length > 4_000_000) return err("Data terlalu besar.", 413);

  let rows: Rows;
  try {
    rows = toRows({ friends: d.friends, bills: d.bills });
  } catch {
    return err("Data bill tidak valid.", 400);
  }

  const { data, error } = await db().rpc("save_state", {
    p: rows,
    base_rev: body.baseRev ?? null,
    force: !!body.force,
  });
  if (error) return err(error.message, 500);
  if (data?.conflict) return err("Data di server lebih baru dari perangkat ini.", 409, { rev: data.rev });
  return NextResponse.json({ rev: data.rev });
}
