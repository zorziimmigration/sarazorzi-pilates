import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { Site } from "@/components/site/site";
import { publicStudio } from "@/lib/public-studio";
import { siteMetadata } from "@/components/site/metadata";
import { supabaseConfig } from "@/lib/env";

export const metadata: Metadata = siteMetadata;
export const viewport: Viewport = { maximumScale: 5, userScalable: true };

/** O mesmo site da raiz do domínio, para a Sara ver a prévia dentro do app antes de abrir ao público. */
export default async function SitePage() {
  if (!supabaseConfig().ok) redirect("/entrar");
  const s = await publicStudio();
  if (!s) redirect("/entrar");
  return <Site s={s} login="/entrar" />;
}
