/** QRIS mengikuti EMVCo MPM: deretan TLV (tag 2 digit, panjang 2 digit, isi). */

type Tlv = { tag: string; value: string };

export function parseTlv(s: string): Tlv[] {
  const out: Tlv[] = [];
  let i = 0;
  while (i < s.length) {
    const tag = s.slice(i, i + 2);
    const len = parseInt(s.slice(i + 2, i + 4), 10);
    if (!/^\d{2}$/.test(tag) || !Number.isFinite(len) || i + 4 + len > s.length) {
      throw new Error("Kode QRIS tidak valid.");
    }
    out.push({ tag, value: s.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return out;
}

const enc = (t: Tlv) => t.tag + String(t.value.length).padStart(2, "0") + t.value;

/** CRC16/CCITT-FALSE (poly 0x1021, init 0xFFFF), 4 hex huruf besar. */
export function crc16(s: string): string {
  let crc = 0xffff;
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function validateQris(raw: string): { ok: true; merchant: string } | { ok: false; reason: string } {
  const s = raw.trim();
  if (!s.startsWith("000201")) return { ok: false, reason: "Bukan kode QRIS." };
  try {
    const tlv = parseTlv(s);
    const last = tlv[tlv.length - 1];
    if (last.tag !== "63" || last.value.length !== 4) return { ok: false, reason: "QRIS tidak punya checksum." };
    if (crc16(s.slice(0, -4)) !== last.value.toUpperCase()) return { ok: false, reason: "Checksum QRIS tidak cocok." };
    const name = tlv.find((t) => t.tag === "59")?.value ?? "";
    return { ok: true, merchant: name };
  } catch (e) {
    return { ok: false, reason: (e as Error).message };
  }
}

/** Ubah QRIS statis jadi dinamis dengan nominal tertentu (rupiah bulat). */
export function withAmount(staticQris: string, amount: number): string {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Nominal harus bilangan bulat positif.");
  const v = validateQris(staticQris);
  if (!v.ok) throw new Error(v.reason);

  const tlv = parseTlv(staticQris.trim()).filter((t) => t.tag !== "63" && t.tag !== "54");
  const method = tlv.find((t) => t.tag === "01");
  if (method) method.value = "12"; // 11 = statis, 12 = dinamis

  const amt: Tlv = { tag: "54", value: String(amount) };
  const at = tlv.findIndex((t) => t.tag === "53");
  tlv.splice(at >= 0 ? at + 1 : tlv.length, 0, amt);

  const body = tlv.map(enc).join("") + "6304";
  return body + crc16(body);
}
