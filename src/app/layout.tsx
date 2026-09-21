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
    icon: "/icon.png",
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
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
