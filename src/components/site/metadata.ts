import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";

const title = "Studio Sara Zorzi | Pilates e fisioterapia em Jundiaí";
const description = "Pilates em turmas pequenas, com a fisioterapeuta Sara Zorzi, no Jardim Samambaia, em Jundiaí. Peça sua aula experimental.";
export const siteMetadata: Metadata = {
  metadataBase: new URL(SITE_URL), title, description, manifest: null, alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Studio Sara Zorzi", locale: "pt_BR", type: "website", images: ["/brand/fotos/sala.jpg"] },
};
