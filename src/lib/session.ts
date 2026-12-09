import { COOKIE, LOGIN_CODE } from "./auth-config";

// Tanda sesi = HMAC(kode) dengan kunci rahasia server, jadi tidak bisa dipalsukan dari browser.
async function sign(): Promise<string> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(`session:${LOGIN_CODE}`));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

export const sessionValue = sign;

export function codeOk(given: unknown): boolean {
  return typeof given === "string" && same(given, LOGIN_CODE);
}

export async function authed(cookieHeader: string | null): Promise<boolean> {
  const m = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  return same(m[1], await sign());
}
