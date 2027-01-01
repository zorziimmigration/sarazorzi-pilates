"use client";
import { useRef } from "react";
import { Eraser } from "lucide-react";
import { SIGN_H, SIGN_W } from "@/lib/contract";

/** Traço mínimo para valer como assinatura. */
export const signedEnough = (path: string) => path.length > 60;

export function SignaturePad({ path, onChange }: { path: string; onChange: (p: string) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const cur = useRef(path);
  const point = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect(), f = (v: number, max: number) => String(Math.round(Math.min(max, Math.max(0, v)) * 10) / 10);
    return `${f(((e.clientX - r.left) / r.width) * SIGN_W, SIGN_W)} ${f(((e.clientY - r.top) / r.height) * SIGN_H, SIGN_H)}`;
  };
  const add = (s: string) => { if (cur.current.length + s.length > 29000) return; cur.current += s; onChange(cur.current); };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between"><span className="text-sm text-muted" id="pad-label">Assine com o dedo ou o mouse</span>{path && <button type="button" className="btn h-11 px-3 text-sm text-muted" onClick={() => { cur.current = ""; onChange(""); }}><Eraser size={16} aria-hidden /> Limpar</button>}</div>
      <svg ref={svg} viewBox={`0 0 ${SIGN_W} ${SIGN_H}`} role="img" aria-labelledby="pad-label" className="w-full cursor-crosshair touch-none select-none rounded-2xl border border-line bg-bg"
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const p = point(e); add(`M ${p} L ${p} `); }}
        onPointerMove={(e) => { if (drawing.current) add(`L ${point(e)} `); }}
        onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }}>
        <line x1={24} x2={SIGN_W - 24} y1={108} y2={108} stroke="var(--gold)" strokeWidth={1} strokeDasharray="3 4" />
        <path d={path || undefined} fill="none" stroke="var(--brand-deep)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
