"use client";
import { useEffect, useState } from "react";
import { Smartphone, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void> };

export function InstallHint() {
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (standalone || localStorage.getItem("install-dismissed")) return;
    const timer = window.setTimeout(() => {
      setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
      setShow(true);
    }, 0);
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener("beforeinstallprompt", h);
    return () => { window.clearTimeout(timer); window.removeEventListener("beforeinstallprompt", h); };
  }, []);
  if (!show) return null;
  return (
    <aside className="card relative">
      <button aria-label="Fechar" className="absolute right-3 top-3 text-muted" onClick={() => { localStorage.setItem("install-dismissed", "1"); setShow(false); }}><X size={18} /></button>
      <p className="font-semibold flex items-center gap-2"><Smartphone size={18} aria-hidden /> Seu Pilates, sempre com você.</p>
      <p className="text-sm text-muted mt-1">
        {ios
          ? "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”."
          : "Adicione o app à tela inicial do seu celular para consultar seus horários com um toque."}
      </p>
      {evt && <button className="btn-soft mt-3 w-full" onClick={() => evt.prompt()}>Instalar aplicativo</button>}
    </aside>
  );
}
