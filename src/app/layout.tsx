import type { Metadata, Viewport } from "next";
import "./globals.css";
import { asset } from "@/lib/basePath";

export const metadata: Metadata = {
  title: "نقشه سه‌بعدی دانشگاه آزاد مشهد | کیان زرندی",
  description:
    "نقشه سه‌بعدی پردیس قاسم‌آباد دانشگاه آزاد مشهد — ساختهٔ کیان زرندی. پیدا کردن دانشکده، کلاس، سلف و پارکینگ.",
  applicationName: "نقشه سه‌بعدی دانشگاه آزاد مشهد",
  authors: [{ name: "کیان زرندی", url: "https://github.com/kianPk" }],
  creator: "کیان زرندی",
  publisher: "کیان زرندی",
  appleWebApp: {
    capable: true,
    title: "نقشه دانشگاه آزاد مشهد",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: asset("/brand/iau-logo.png"),
    apple: asset("/brand/iau-logo.png"),
  },
  manifest: asset("/manifest.webmanifest"),
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#b7cce0",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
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
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="نقشه دانشگاه آزاد مشهد" />
        <meta name="author" content="کیان زرندی" />
      </head>
      <body className="antialiased font-iransans">{children}</body>
    </html>
  );
}
