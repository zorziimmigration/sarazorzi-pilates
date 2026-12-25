"use client";
import { Share2 } from "lucide-react";

/** Abre o compartilhamento do celular. Onde ele não existe, abre o WhatsApp com a mesma mensagem. */
export function ShareButton({ text, url, children, className = "btn-primary w-full" }: { text: string; url: string; children: React.ReactNode; className?: string }) {
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ text, url }); } catch {} return; }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener");
  };
  return <button type="button" className={className} onClick={share}><Share2 size={19} aria-hidden /> {children}</button>;
}
