import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "نقشه سه‌بعدی پردیس دانشگاه آزاد مشهد",
  description:
    "نقشه سه‌بعدی پردیس قاسم‌آباد دانشگاه آزاد اسلامی واحد مشهد برای پیدا کردن ساختمان‌ها، طبقات و کلاس‌ها",
  applicationName: "IAU Mashhad 3D Campus",
};

export const viewport: Viewport = {
  themeColor: "#1f4d3a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body className="antialiased font-iransans">{children}</body>
    </html>
  );
}
