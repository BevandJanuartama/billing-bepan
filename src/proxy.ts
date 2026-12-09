import { NextResponse, type NextRequest } from "next/server";
import { authed } from "@/lib/session";

export async function proxy(req: NextRequest) {
  if (await authed(req.headers.get("cookie"))) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!login|api/login|api/logout|_next/|favicon.ico).*)"],
};
