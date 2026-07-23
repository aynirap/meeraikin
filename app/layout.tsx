import type { Metadata } from "next";
import { Mitr, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";

// ฟอนต์หัวข้อ — กลมมน เข้ากับลายมือในโลโก้
const mitr = Mitr({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font-display",
});

// ฟอนต์เนื้อหา — อ่านง่าย
const noto = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "มีไรกิน",
  description: "สแกน สั่ง เสิร์ฟ — สั่งอาหารง่ายๆ ที่โต๊ะคุณ",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body className={`${mitr.variable} ${noto.variable} font-body`}>
        {children}
      </body>
    </html>
  );
}