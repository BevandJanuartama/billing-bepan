import { describe, expect, it } from "vitest";
import { crc16, parseTlv, validateQris, withAmount } from "./qris";

const tl = (tag: string, v: string) => tag + String(v.length).padStart(2, "0") + v;
const build = (parts: string[]) => {
  const b = parts.join("") + "6304";
  return b + crc16(b);
};
const STATIC = build([
  tl("00", "01"),
  tl("01", "11"),
  tl("26", tl("00", "ID.CO.QRIS.WWW") + tl("01", "ID1234567890123") + tl("02", "ID2024000001") + tl("03", "UMI")),
  tl("51", tl("00", "ID.CO.QRIS.WWW") + tl("02", "ID1020001") + tl("03", "UMI")),
  tl("52", "5812"),
  tl("53", "360"),
  tl("58", "ID"),
  tl("59", "WARUNG BEVAN"),
  tl("60", "BANDUNG"),
]);

describe("qris", () => {
  it("crc16 sesuai vektor baku CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
  it("memvalidasi QRIS statis dan menolak yang rusak", () => {
    expect(validateQris(STATIC)).toEqual({ ok: true, merchant: "WARUNG BEVAN" });
    expect(validateQris(STATIC.replace("WARUNG", "WARONG")).ok).toBe(false);
    expect(validateQris("hello").ok).toBe(false);
  });
  it("menambah nominal, jadi dinamis, checksum benar", () => {
    const d = withAmount(STATIC, 45750);
    expect(validateQris(d).ok).toBe(true);
    const t = parseTlv(d);
    expect(t.find((x) => x.tag === "01")?.value).toBe("12");
    expect(t.find((x) => x.tag === "54")?.value).toBe("45750");
    // tag 54 tepat setelah mata uang (53)
    const tags = t.map((x) => x.tag);
    expect(tags.indexOf("54")).toBe(tags.indexOf("53") + 1);
    expect(tags[tags.length - 1]).toBe("63");
  });
  it("mengganti nominal lama, bukan menumpuk", () => {
    const d = withAmount(withAmount(STATIC, 1000), 2000);
    expect(parseTlv(d).filter((x) => x.tag === "54")).toEqual([{ tag: "54", value: "2000" }]);
  });
  it("menolak nominal tidak valid", () => {
    expect(() => withAmount(STATIC, 0)).toThrow();
    expect(() => withAmount(STATIC, 10.5)).toThrow();
  });
});
