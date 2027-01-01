"use client";
import { useEffect, useRef, useState } from "react";
import { StudioVideo } from "@/components/studio-video";

const FADE = 600;
// Abertura: vídeo de 4 s do estúdio, uma vez por sessão ao abrir o app (toque para pular).
export function Splash() {
  const [clip, setClip] = useState<"abertura" | "estudio" | null>(null);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const opened = useRef(0);
  const started = useRef(false);
  const leaveIn = (ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setLeaving(true); timer.current = setTimeout(() => setClip(null), FADE); }, ms);
  };
  useEffect(() => {
    if (sessionStorage.getItem("sz_splash") || document.querySelector(".site") || location.pathname.startsWith("/aula-experimental")) return; // as páginas públicas abrem direto
    sessionStorage.setItem("sz_splash", "1");
    opened.current = Date.now();
    setClip(matchMedia("(min-width: 768px)").matches ? "estudio" : "abertura"); // eslint-disable-line react-hooks/set-state-in-effect
    leaveIn(3600);
  }, []);
  // o vídeo toca inteiro se começar logo; em internet lenta a abertura não se prolonga
  const onPlaying = () => {
    if (started.current) return;
    started.current = true;
    if (Date.now() - opened.current < 2000) leaveIn(3700);
  };
  if (!clip) return null;
  return (
    <div onClick={() => { if (!leaving) leaveIn(0); }}
      style={{ bottom: "-20vh", paddingBottom: "20vh" }}
      className={`fixed inset-x-0 top-0 z-[100] flex flex-col justify-end overflow-hidden bg-[#1b3d69] text-white transition-opacity duration-[600ms] ${leaving ? "opacity-0" : "opacity-100"}`}>
      <div className="absolute inset-x-0 top-0 h-[72lvh] [mask-image:linear-gradient(#000_72%,transparent)] md:h-[84lvh]"><StudioVideo clip={clip} loop={false} onPlaying={onPlaying} /></div>
      <div className="relative flex flex-col items-center px-8 pb-[calc(env(safe-area-inset-bottom)+4.5rem)] text-center md:pb-14">
        <p className="sz-rise text-xs font-medium tracking-[.35em] text-[#f1e2bd]" style={{ animationDelay: ".1s" }}>BEM-VINDA(O) AO</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-ouro.png" alt="Sara Zorzi" className="sz-rise mt-4 h-20 w-auto drop-shadow-lg" style={{ animationDelay: ".35s" }} />
        <div className="sz-line mt-5 h-px w-28 bg-gradient-to-r from-transparent via-[#e2c27a] to-transparent" />
        <p className="sz-rise mt-4 font-serif text-2xl italic text-[#f6ead0]" style={{ animationDelay: ".9s" }}>Seu momento de cuidar de você.</p>
      </div>
    </div>
  );
}
