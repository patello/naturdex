import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { db } from "@/lib/db";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NaturDex",
  description: "Fotografera, identifiera och samla arter i den svenska naturen.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "NaturDex",
  },
};

export const viewport: Viewport = {
  themeColor: "#10B981",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const dynamic = "force-dynamic";

function getCollectionCount(): number {
  const row = db.prepare("SELECT COUNT(*) AS n FROM discoveries").get() as {
    n: number;
  };
  return row.n;
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const collectionCount = getCollectionCount();
  return (
    <html
      lang="sv"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-100dvh flex-col bg-obsidian text-slate-50">
        <Header collectionCount={collectionCount} />
        <main className="flex flex-1 flex-col">{children}</main>
        <BottomNav />
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
