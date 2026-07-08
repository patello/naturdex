import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Playfair_Display, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { ServiceWorkerRegistration } from "@/components/ServiceWorkerRegistration";
import { db } from "@/lib/db";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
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
  themeColor: "#064e3b",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const dynamic = "force-dynamic";

function getStats(): { collected: number; total: number } {
  const collectedRow = db.prepare("SELECT COUNT(*) AS n FROM discoveries").get() as {
    n: number;
  };
  const totalRow = db.prepare("SELECT COUNT(*) AS n FROM species").get() as {
    n: number;
  };
  return { collected: collectedRow.n, total: totalRow.n };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { collected, total } = getStats();
  return (
    <html
      lang="sv"
      className={`${jakarta.variable} ${playfair.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex h-dvh justify-center overflow-hidden bg-page">
        <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-canvas text-ink shadow-2xl">
          <Header collected={collected} total={total} />
          <main className="flex flex-1 flex-col overflow-y-auto">{children}</main>
          <BottomNav />
          <ServiceWorkerRegistration />
        </div>
      </body>
    </html>
  );
}
