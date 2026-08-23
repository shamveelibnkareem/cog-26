import type { Metadata } from "next";
import "./globals.css";
import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "ArtFest Arena - Multi-Role Festival Platform",
  description: "Digital Platform for Art Exhibitions, Digital Judging, QR Entry Check-In, and Live Standings",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased bg-black text-slate-100 min-h-screen flex flex-col justify-between">
        <div className="flex-1">{children}</div>
        <Footer />
      </body>
    </html>
  );
}


