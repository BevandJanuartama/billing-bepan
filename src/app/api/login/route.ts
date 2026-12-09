import { NextResponse } from "next/server";
import { COOKIE, COOKIE_MAX_AGE } from "@/lib/auth-config";
import { codeOk, sessionValue } from "@/lib/session";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!codeOk(body?.code)) {
    await new Promise((r) => setTimeout(r, 700)); // memperlambat tebak-tebakan
    return NextResponse.json({ error: "Kode salah." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await sessionValue(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  return res;
}
