import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import ConditionalFooter from "@/components/layout/ConditionalFooter";

const aguda = localFont({
  src: [
    {
      path: "../../public/fonts/Aguda-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/Aguda-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/Aguda-Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/Aguda-Black.ttf",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-aguda",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://cognizium.in"),
  title: "COGNIZIUM | Zarrah Horizon",
  description: "Official Digital Platform for Cognizium 26 - Zarrah Horizon.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth font-sans" suppressHydrationWarning>
      <body className={`${aguda.variable} font-sans antialiased bg-black text-slate-100 min-h-screen flex flex-col justify-between`}>
        <div className="flex-1 w-full">{children}</div>
        <ConditionalFooter />
      </body>
    </html>
  );
}
