import { Splash } from "@/components/splash";
import type { Metadata, Viewport } from "next";
import { Inter, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { SWRegister } from "@/components/sw-register";
import { supabaseConfig } from "@/lib/env";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Cormorant_Garamond({ variable: "--font-serif-brand", subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: brand.name,
  description: "Agenda e gestão do estúdio " + brand.name,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: brand.shortName, statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192-v2.png", apple: "/icons/apple-touch-icon-v2.png" },
};
export const viewport: Viewport = { themeColor: "#16335a", width: "device-width", initialScale: 1, minimumScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sb = supabaseConfig();
  return (
    <html lang="pt-BR" className={`${inter.variable} ${serif.variable} antialiased`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        {/* app instalado no iPhone: marca antes de desenhar, para as barras já nascerem presas */}
        <script dangerouslySetInnerHTML={{ __html: "if(navigator.standalone)document.documentElement.dataset.app='ios'" }} />
        {children}
        <SWRegister />
        <Splash />
        {sb.ok ? (
          <script dangerouslySetInnerHTML={{ __html: `window.__SB__=${JSON.stringify({ url: sb.url, key: sb.key }).replace(/</g, "\\u003c")}` }} />
        ) : (
          <div role="alert" className="fixed bottom-24 inset-x-4 z-50 rounded-xl bg-danger text-white p-3 text-sm">
            Configuração do servidor incompleta: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no Cloudflare.
          </div>
        )}
      </body>
    </html>
  );
}
