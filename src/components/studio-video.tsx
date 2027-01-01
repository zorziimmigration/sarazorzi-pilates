"use client";
import { useEffect, useRef, useState } from "react";

const CLIPS = { abertura: "/brand/video/abertura-1", estudio: "/brand/video/estudio-1" };
const ready = new Map<string, Promise<string>>();

// O Safari só toca vídeo por URL se o servidor aceitar requisições parciais (Range), e a hospedagem não aceita.
// Por isso o arquivo é baixado inteiro (são pequenos) e reaproveitado entre as telas.
function load(src: string) {
  let p = ready.get(src);
  if (!p) {
    p = fetch(src).then((r) => { if (!r.ok) throw new Error(`vídeo ${r.status}`); return r.blob(); }).then((b) => URL.createObjectURL(b));
    p.catch(() => ready.delete(src));
    ready.set(src, p);
  }
  return p;
}

// Vídeo decorativo do estúdio, sem som. A foto aparece na hora e continua no lugar se o vídeo não puder tocar.
export function StudioVideo({ clip = "estudio", loop = true, className = "", position = "50% 50%", onPlaying }: { clip?: keyof typeof CLIPS; loop?: boolean; className?: string; position?: string; onPlaying?: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const base = CLIPS[clip];
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let on = true;
    load(`${base}.mp4`).then((url) => {
      const v = ref.current;
      if (!on || !v) return;
      v.muted = true; // o React não escreve o atributo, e sem ele o iPhone bloqueia o início automático
      v.src = url;
      return v.play();
    }).catch(() => {}); // sem rede ou em modo de economia de bateria: fica a foto
    return () => { on = false; };
  }, [base]);
  return (
    <div className={`absolute inset-0 bg-cover ${className}`} style={{ backgroundImage: `url(${base}.jpg)`, backgroundPosition: position }} aria-hidden>
      <video ref={ref} muted playsInline loop={loop} disablePictureInPicture tabIndex={-1} onPlaying={() => { setPlaying(true); onPlaying?.(); }}
        className={`pointer-events-none size-full object-cover transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`} style={{ objectPosition: position }} />
    </div>
  );
}
