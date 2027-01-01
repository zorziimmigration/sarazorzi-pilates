"use client";
import { useRef } from "react";
import { LEVELS, viewLabel, type PostureLines, type PosturePhoto } from "@/lib/posture";
import { shortDate } from "@/lib/format";

type Key = keyof PostureLines;
const clamp = (v: number) => Math.round(Math.min(99, Math.max(1, v)) * 10) / 10;

/** Foto com as linhas de referência por cima. Com `onLines`, as linhas podem ser arrastadas ou movidas pelas setas. */
export function PostureImage({ photo, lines, show = true, onLines, className = "" }: { photo: PosturePhoto; lines?: PostureLines; show?: boolean; onLines?: (l: PostureLines) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const l = lines ?? photo.lines;
  const move = (k: Key, e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = box.current!.getBoundingClientRect();
    onLines!({ ...l, [k]: clamp(k === "prumo" ? ((e.clientX - r.left) / r.width) * 100 : ((e.clientY - r.top) / r.height) * 100) });
  };
  const keys = (k: Key, e: React.KeyboardEvent) => {
    const d = { ArrowLeft: -0.5, ArrowUp: -0.5, ArrowRight: 0.5, ArrowDown: 0.5 }[e.key];
    if (d) { e.preventDefault(); onLines!({ ...l, [k]: clamp(l[k] + d) }); }
  };
  const handle = (k: Key, label: string) => (
    <span key={`h-${k}`} role="slider" tabIndex={0} aria-label={`Linha: ${label}`} aria-valuemin={1} aria-valuemax={99} aria-valuenow={l[k]} aria-orientation={k === "prumo" ? "horizontal" : "vertical"}
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => move(k, e)} onKeyDown={(e) => keys(k, e)}
      style={k === "prumo" ? { left: `${l[k]}%` } : { top: `${l[k]}%` }}
      className={`absolute touch-none focus-visible:outline-2 focus-visible:outline-white ${k === "prumo" ? "inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize" : "inset-x-0 h-11 -translate-y-1/2 cursor-ns-resize"}`}>
      <span className={`absolute grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#ecd59b] to-[#c9a352] text-sm font-semibold text-[#2a2008] shadow-md ${k === "prumo" ? "bottom-1 left-1/2 -translate-x-1/2" : "right-1 top-1/2 -translate-y-1/2"}`} aria-hidden>{k === "prumo" ? "↔" : "↕"}</span>
    </span>
  );
  return (
    <div ref={box} className={`relative aspect-[3/4] select-none overflow-hidden rounded-2xl bg-brand-soft ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, entregue com a sessão de quem pede */}
      <img src={`/postura/${photo.path}`} alt={`${viewLabel(photo.view)}, ${shortDate(photo.taken_on)}`} draggable={false} className="absolute inset-0 size-full object-cover" />
      {show && <>
        <span aria-hidden className="absolute inset-y-0 w-0 border-l-2 border-[#f0c95c] mix-blend-normal drop-shadow-[0_0_1px_rgba(0,0,0,.8)]" style={{ left: `${l.prumo}%` }} />
        {LEVELS.map(([k, t]) => (
          <span key={k} aria-hidden className="absolute inset-x-0 border-t-[1.5px] border-dashed border-white drop-shadow-[0_0_1px_rgba(0,0,0,.95)]" style={{ top: `${l[k]}%` }}>
            {onLines && <span className="absolute left-1 top-0.5 rounded-md bg-[#14243b]/75 px-1.5 py-0.5 text-[.65rem] leading-none text-white">{t}</span>}
          </span>
        ))}
      </>}
      {onLines && <>{handle("prumo", "prumo")}{LEVELS.map(([k, t]) => handle(k, t))}</>}
    </div>
  );
}
