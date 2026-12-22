import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import { themeScript } from "./theme-script";
import "./globals.css";

// Geist has no Greek letters, so π and θ come from Inter. The automatic fallback is off because it would supply them from Arial first.
const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap", adjustFontFallback: false });
const greek = Inter({ subsets: ["greek"], variable: "--font-inter", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-gm", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "GraphSmart",
  description: "Interactive math graphs and physics simulations",
  appleWebApp: { capable: true, title: "GraphSmart", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffffff" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${greek.variable} ${mono.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
