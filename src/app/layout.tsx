import type { Metadata, Viewport } from "next";
import "./globals.css";
import { asset } from "@/lib/basePath";

export const metadata: Metadata = {
  title: "نقشه سه‌بعدی پردیس دانشگاه آزاد مشهد",
  description:
    "نقشه سه‌بعدی پردیس قاسم‌آباد دانشگاه آزاد اسلامی واحد مشهد برای پیدا کردن ساختمان‌ها، طبقات و کلاس‌ها",
  applicationName: "IAU Mashhad 3D Campus",
  appleWebApp: {
    capable: true,
    title: "IAU Mashhad 3D",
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
  themeColor: "#1f4d3a",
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
        <meta name="apple-mobile-web-app-title" content="IAU Mashhad 3D" />
      </head>
      <body className="antialiased font-iransans">{children}</body>
    </html>
  );
}
