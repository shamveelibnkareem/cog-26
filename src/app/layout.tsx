import type { Metadata } from "next";
import "./globals.css";
import Footer from "@/components/layout/Footer";
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: "COGNIZIUM | Zarrah Horizon",
  description: "Official Digital Platform for Cognizium 26 - Zarrah Horizon.",
  icons: {
    icon: "/favicon.ico.png",
    shortcut: "/favicon.ico.png",
    apple: "/favicon.ico.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased bg-black text-slate-100 min-h-screen flex flex-col justify-between">
        <div className="flex-1 w-full">{children}</div>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}


