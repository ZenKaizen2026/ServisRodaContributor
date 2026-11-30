import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "bootstrap-icons/font/bootstrap-icons.css";
import { UI_TEXT } from "@/lib/constants/ui-text";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ServisRoda — Operasional Bengkel & Pelacakan Servis",
  description:
    "Sistem antrean bengkel motor mandiri, dashboard operasional, tautan pelacakan pelanggan tanpa login, dan persetujuan biaya tambahan.",
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "32x32" },
      { url: "/favicon-32x32.png?v=2", sizes: "32x32", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F6F8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-gray-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-btn focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-primary-dark"
        >
          {UI_TEXT.skipToContent}
        </a>
        {children}
      </body>
    </html>
  );
}
