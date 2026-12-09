import type { Metadata, Viewport } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans-app", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-app", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Split Bill", template: "%s · Split Bill" },
  description: "Catatan patungan pribadi.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f4f1ea", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
