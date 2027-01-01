"use client";
import { useRef, useState } from "react";
import { Dumbbell, Play, VideoOff } from "lucide-react";
import { clock } from "@/lib/exercises";

/** Miniatura quadrada, para listas. */
export function ExerciseThumb({ poster, className = "size-14" }: { poster: string | null; className?: string }) {
  return (
    <span className={`${className} grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#3d72b0] to-[#1b3d69] text-[#f0dca9]`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, já no tamanho certo */}
      {poster ? <img src={`/exercicio/${poster}`} alt="" loading="lazy" className="size-full object-cover" /> : <Dumbbell size={20} />}
    </span>
  );
}

/** Vídeo do exercício: só baixa quando a pessoa toca. `src` e `poster` aceitam arquivo guardado ou prévia local. */
export function ExerciseVideo({ src, poster, title, seconds, ratio }: { src: string | null; poster: string | null; title: string; seconds?: number | null; ratio?: number | null }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false), [failed, setFailed] = useState(false);
  const url = (f: string) => (f.startsWith("blob:") ? f : `/exercicio/${f}`);
  if (!src) return null;
  const play = () => { setFailed(false); setOn(true); if (failed) ref.current?.load(); ref.current?.play().catch(() => { /* o erro aparece pelo onError */ }); };
  return (
    <div className="relative mx-auto w-full overflow-hidden rounded-2xl bg-[#12233a] md:max-w-sm" style={{ aspectRatio: Math.min(16 / 9, Math.max(4 / 5, ratio || 16 / 9)) }}>
      <video ref={ref} src={url(src)} poster={poster ? url(poster) : undefined} preload="none" playsInline controls={on && !failed} aria-label={`Vídeo: ${title}`}
        onError={() => { if (on) setFailed(true); }} className={`absolute inset-0 size-full ${on ? "object-contain" : "object-cover"}`} />
      {(!on || failed) && (
        <button type="button" onClick={play} aria-label={`Assistir ao vídeo de ${title}`} className="absolute inset-0 grid place-items-center bg-gradient-to-t from-[#12233a]/55 to-transparent focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#e2c27a]">
          {failed ? <span className="flex flex-col items-center gap-2 px-6 text-center text-sm text-white"><VideoOff size={26} aria-hidden />O vídeo não abriu. Toque para tentar de novo.</span>
            : <span className="grid size-16 place-items-center rounded-full bg-gradient-to-br from-[#ecd59b] to-[#c9a352] text-[#2a2008] shadow-[0_12px_28px_-8px_rgba(0,0,0,.6)]"><Play size={26} className="ml-1" fill="currentColor" aria-hidden /></span>}
          {!failed && seconds ? <span className="absolute bottom-3 right-3 rounded-full bg-[#12233a]/75 px-2.5 py-1 text-xs font-medium text-white">{clock(seconds)}</span> : null}
        </button>
      )}
    </div>
  );
}
