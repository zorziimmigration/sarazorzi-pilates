import type { Metadata, Viewport } from "next";
import { Inter, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { SWRegister } from "@/components/sw-register";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Cormorant_Garamond({ variable: "--font-serif-brand", subsets: ["latin"], weight: ["500", "600"] });

export const metadata: Metadata = {
  title: brand.name,
  description: "Agenda e gestão do estúdio " + brand.name,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#3f5a4a", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${serif.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        {children}
        <SWRegister />
      </body>
    </html>
  );
}
