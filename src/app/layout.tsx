import type { Metadata, Viewport } from "next";
import "./globals.css";
import { asset } from "@/lib/basePath";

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
  // keep layout above iOS Safari chrome when possible
  interactiveWidget: "resizes-content",
};

const fontFaces = `
@font-face{font-family:IRANSans;src:url("${asset("/fonts/IRANSansWeb_UltraLight.woff2")}") format("woff2");font-weight:200;font-style:normal;font-display:swap}
@font-face{font-family:IRANSans;src:url("${asset("/fonts/IRANSansWeb_Light.woff2")}") format("woff2");font-weight:300;font-style:normal;font-display:swap}
@font-face{font-family:IRANSans;src:url("${asset("/fonts/IRANSansWeb.woff2")}") format("woff2");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:IRANSans;src:url("${asset("/fonts/IRANSansWeb_Medium.woff2")}") format("woff2");font-weight:500;font-style:normal;font-display:swap}
@font-face{font-family:IRANSans;src:url("${asset("/fonts/IRANSansWeb_Bold.woff2")}") format("woff2");font-weight:700;font-style:normal;font-display:swap}
`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <head>
        <style dangerouslySetInnerHTML={{ __html: fontFaces }} />
      </head>
      <body className="antialiased font-iransans">{children}</body>
    </html>
  );
}
