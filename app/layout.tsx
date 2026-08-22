import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});

export const metadata: Metadata = {
  title: {
    default: "CKPro — Sistem Pencatatan Cukai",
    template: "%s | CKPro",
  },
  description:
    "Sistem pencatatan dan pelaporan cukai hasil tembakau (SKT & TIS) internal perusahaan",
  robots: "noindex, nofollow", // sistem internal, jangan diindeks
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
