import { NextResponse } from "next/server";
import { ownerOk } from "@/lib/server";

export const maxDuration = 60;

const PROMPT = `Kamu membaca foto struk atau bill restoran/belanja di Indonesia.
Ekstrak ke JSON sesuai skema. Aturan:
- Semua uang berupa bilangan bulat rupiah tanpa titik/koma (45.000 -> 45000).
- "price" adalah total harga baris itu (harga satuan x qty), BUKAN harga satuan.
- "qty" jumlah porsi, minimal 1.
- "discount" adalah potongan/promo yang tertulis tepat di bawah atau di samping item itu (nominal positif, mis. -5.000 -> 5000); 0 jika tidak ada. Jangan kurangkan dari "price".
- Jangan masukkan pajak, service, diskon, atau total sebagai item.
- Diskon yang berlaku untuk seluruh bill (bukan per item) masuk ke field "discount" tingkat atas.
- tax/service/discount/shipping adalah nominal rupiah dari struk; 0 jika tidak ada.
- "title" nama tempat/toko jika terbaca, kosong jika tidak.
- "total" adalah total akhir yang harus dibayar menurut struk (setelah semua diskon dan pajak); 0 jika tidak terbaca.
- Jika foto bukan struk, kembalikan items kosong.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          price: { type: "INTEGER" },
          qty: { type: "INTEGER" },
          discount: { type: "INTEGER" },
        },
        required: ["name", "price", "qty", "discount"],
      },
    },
    tax: { type: "INTEGER" },
    service: { type: "INTEGER" },
    discount: { type: "INTEGER" },
    shipping: { type: "INTEGER" },
    total: { type: "INTEGER" },
  },
  required: ["items", "tax", "service", "discount", "shipping", "total"],
};

const err = (m: string, s: number) => NextResponse.json({ error: m }, { status: s });

export async function POST(req: Request) {
  if (!ownerOk(req.headers.get("x-owner-key"))) return err("Kunci pemilik salah.", 401);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return err("GEMINI_API_KEY belum diisi.", 500);

  let image: string, mime: string;
  try {
    ({ image, mime } = await req.json());
  } catch {
    return err("Body bukan JSON.", 400);
  }
  if (typeof image !== "string" || !/^image\/(jpeg|png|webp|heic|heif)$/.test(mime) || image.length > 4_000_000) {
    return err("Gambar tidak valid atau terlalu besar.", 400);
  }

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: image } }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0 },
    }),
    signal: AbortSignal.timeout(50_000),
  }).catch((e: Error) => e);

  if (r instanceof Error) return err("Gemini tidak merespons. Coba lagi.", 504);
  if (!r.ok) return err(`Gemini menolak (${r.status}).`, 502);

  try {
    const j = await r.json();
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const d = JSON.parse(text);
    const int = (n: unknown) => Math.max(0, Math.round(Number(n) || 0));
    return NextResponse.json({
      title: String(d.title ?? "").slice(0, 60),
      items: (Array.isArray(d.items) ? d.items : []).slice(0, 80).map((i: any) => {
        const price = int(i.price);
        return {
          name: String(i.name ?? "").slice(0, 60),
          price,
          qty: Math.max(1, int(i.qty)),
          discount: Math.min(int(i.discount), price),
        };
      }),
      tax: int(d.tax),
      service: int(d.service),
      discount: int(d.discount),
      shipping: int(d.shipping),
      total: int(d.total),
    });
  } catch {
    return err("Hasil scan tidak bisa dibaca. Coba foto yang lebih jelas.", 502);
  }
}
