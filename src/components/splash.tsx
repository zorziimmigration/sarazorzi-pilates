"use client";
import { useEffect, useState } from "react";
import { PilatesArt } from "@/components/pilates-art";
// Abertura de boas-vindas: aparece uma vez por sessão ao abrir o app (~2,8 s; toque para pular).
export function Splash() {
  const [show, setShow] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("sz_splash")) return;
    sessionStorage.setItem("sz_splash", "1");
    setShow(true); // eslint-disable-line react-hooks/set-state-in-effect
    const t1 = setTimeout(() => setLeaving(true), 2600);
    const t2 = setTimeout(() => setShow(false), 3300);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  if (!show) return null;
  return (
    <div onClick={() => { setLeaving(true); setTimeout(() => setShow(false), 500); }}
      style={{ bottom: "-20vh", paddingBottom: "20vh" }}
      className={`fixed inset-x-0 top-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#1b3d69] text-white transition-opacity duration-700 ${leaving ? "opacity-0" : "opacity-100"}`}>
      <div className="absolute inset-0 bg-cover bg-center sz-kenburns" style={{ backgroundImage: "url(/brand/studio-hero-v2.jpg)" }} />
      <div className="absolute inset-0 bg-gradient-to-b from-[#16335a]/85 via-[#234d82]/70 to-[#12294a]/95" />
      <div className="relative flex flex-col items-center px-8 text-center">
        <p className="sz-rise text-xs font-medium tracking-[.35em] text-[#f1e2bd]" style={{ animationDelay: ".1s" }}>BEM-VINDA(O) AO</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-ouro.png" alt="Sara Zorzi" className="sz-rise mt-4 h-20 w-auto drop-shadow-lg" style={{ animationDelay: ".35s" }} />
        <div className="sz-line mt-6 h-px w-28 bg-gradient-to-r from-transparent via-[#e2c27a] to-transparent" />
        <p className="sz-rise mt-5 font-serif text-3xl italic text-[#f6ead0]" style={{ animationDelay: ".9s" }}>Seu momento de cuidar de você.</p>
        <PilatesArt className="sz-draw mt-8 w-72 text-[#e2c27a]" />
      </div>
    </div>
  );
}
