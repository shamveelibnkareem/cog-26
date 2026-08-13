import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <body className="antialiased bg-slate-950 text-slate-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}

