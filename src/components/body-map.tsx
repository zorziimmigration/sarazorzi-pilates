"use client";
import { createContext, useContext, useEffect, useId, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { playOuch, setSound, soundOn } from "@/lib/ouch";
import { isSided, painColor, regionLabel, type RegionAnswer, type Side } from "@/lib/intake";

// Figuras em public/corpo, todas em 496x1000. Lado "L" = esquerda da tela.
// As regiões tocáveis são medidas sobre cada figura; "mid" é o eixo do corpo na imagem.
export type Sex = "F" | "M";
const W = 496, H = 1000;
type Hot = { id: string; v?: "L" | "R"; k: "c" | "e" | "l"; a: number[] };
// c=[cx,cy,r] e=[cx,cy,rx,ry] l=[x1,y1,x2,y2,width]
type Def = [id: string, k: Hot["k"], a: number[]];
const build = (mid: number, center: Def[], sided: Def[]): Hot[] => [
  ...center.map(([id, k, a]): Hot => ({ id, k, a })),
  ...sided.flatMap(([id, k, a]): Hot[] => {
    const m = [...a];
    m[0] = 2 * mid - a[0];
    if (k === "l") m[2] = 2 * mid - a[2];
    return [{ id, v: "L", k, a }, { id, v: "R", k, a: m }];
  }),
];
const FIGURES: Record<Sex, { src: string; hots: Hot[] }[]> = {
  M: [
    { src: "/corpo/homem-frente.webp", hots: build(246, [
      ["cabeca", "e", [248, 92, 50, 64]], ["pescoco", "l", [248, 172, 248, 186, 48]],
    ], [
      ["quadril", "e", [186, 482, 40, 34]], ["ombros", "c", [138, 232, 32]],
      ["bracos", "l", [128, 280, 118, 332, 44]], ["bracos", "l", [92, 410, 72, 466, 38]],
      ["cotovelos", "c", [106, 368, 26]], ["punhos_maos", "e", [50, 535, 34, 50]],
      ["coxas", "l", [190, 560, 188, 632, 66]], ["joelhos", "c", [185, 686, 34]],
      ["tornozelos", "c", [168, 886, 22]], ["pes", "e", [152, 942, 36, 28]],
    ]) },
    { src: "/corpo/homem-costas.webp", hots: build(246, [
      ["cabeca", "e", [248, 88, 50, 56]], ["cervical", "l", [248, 162, 248, 192, 42]],
      ["toracica", "l", [247, 246, 247, 316, 72]], ["lombar", "l", [247, 384, 247, 408, 76]],
    ], [
      ["gluteos", "e", [195, 505, 44, 42]], ["ombros", "c", [138, 232, 32]],
      ["bracos", "l", [128, 280, 118, 332, 44]], ["bracos", "l", [92, 410, 74, 466, 38]],
      ["cotovelos", "c", [106, 372, 26]], ["punhos_maos", "e", [50, 535, 34, 50]],
      ["coxas", "l", [189, 590, 188, 636, 66]], ["joelhos", "c", [185, 696, 32]],
      ["panturrilhas", "l", [174, 764, 170, 826, 58]],
      ["tornozelos", "c", [168, 892, 20]], ["pes", "e", [158, 944, 34, 26]],
    ]) },
  ],
  F: [
    { src: "/corpo/mulher-frente.webp", hots: build(248, [
      ["cabeca", "e", [248, 92, 50, 72]], ["pescoco", "l", [248, 172, 248, 188, 46]],
    ], [
      ["quadril", "e", [186, 458, 42, 34]], ["ombros", "c", [150, 230, 30]],
      ["bracos", "l", [138, 278, 128, 334, 42]], ["bracos", "l", [100, 410, 78, 466, 34]],
      ["cotovelos", "c", [115, 370, 25]], ["punhos_maos", "e", [53, 532, 32, 50]],
      ["coxas", "l", [191, 556, 195, 626, 68]], ["joelhos", "c", [198, 688, 33]],
      ["tornozelos", "c", [191, 890, 20]], ["pes", "e", [181, 954, 30, 32]],
    ]) },
    { src: "/corpo/mulher-costas.webp", hots: build(248.5, [
      ["cabeca", "e", [248, 86, 50, 66]], ["cervical", "l", [248, 166, 248, 194, 40]],
      ["toracica", "l", [248, 246, 248, 306, 68]], ["lombar", "l", [248, 372, 248, 396, 72]],
    ], [
      ["gluteos", "e", [193, 480, 46, 42]], ["ombros", "c", [150, 230, 30]],
      ["bracos", "l", [138, 278, 128, 334, 42]], ["bracos", "l", [104, 412, 84, 466, 34]],
      ["cotovelos", "c", [117, 372, 25]], ["punhos_maos", "e", [58, 532, 32, 50]],
      ["coxas", "l", [192, 572, 197, 630, 68]], ["joelhos", "c", [199, 698, 32]],
      ["panturrilhas", "l", [192, 766, 193, 828, 54]],
      ["tornozelos", "c", [195, 896, 18]], ["pes", "e", [189, 954, 30, 30]],
    ]) },
  ],
};

const patientSide = (front: boolean, v?: "L" | "R"): "D" | "E" | undefined =>
  !v ? undefined : front ? (v === "L" ? "D" : "E") : v === "L" ? "E" : "D";

export function toggleShape(regions: RegionAnswer[], id: string, s?: "D" | "E"): RegionAnswer[] {
  const cur = regions.find((r) => r.id === id);
  const rest = regions.filter((r) => r.id !== id);
  if (!isSided(id) || !s) return cur ? rest : [...regions, { id }];
  if (!cur) return [...regions, { id, side: s }];
  const other: Side = s === "D" ? "E" : "D";
  if (!cur.side) return regions.map((r) => (r.id === id ? { ...r, side: s } : r));
  if (cur.side === "A") return regions.map((r) => (r.id === id ? { ...r, side: other } : r));
  if (cur.side === s) return rest;
  return regions.map((r) => (r.id === id ? { ...r, side: "A" } : r));
}

type Mood = "hurt" | "relief" | null;
function Figure({ front, regions, onPick, sex }: { front: boolean; regions: RegionAnswer[]; onPick?: (id: string, s?: "D" | "E") => void; sex: Sex }) {
  const g = useId().replace(/:/g, "");
  const { src, hots } = FIGURES[sex][front ? 0 : 1];
  const [fx, setFx] = useState<{ mood: Mood; x: number; y: number; n: number }>({ mood: null, x: 0, y: 0, n: 0 });
  useEffect(() => {
    if (!fx.mood) return;
    const t = setTimeout(() => setFx((f) => ({ ...f, mood: null })), 1100);
    return () => clearTimeout(t);
  }, [fx.n, fx.mood]);
  const react = (h: Hot, wasOn: boolean) => {
    const mood: Mood = wasOn ? "relief" : "hurt";
    const [x, y] = h.k === "l" ? [(h.a[0] + h.a[2]) / 2, (h.a[1] + h.a[3]) / 2] : [h.a[0], h.a[1]];
    setFx((f) => ({ mood, x, y, n: f.n + 1 }));
    playOuch(mood);
    if (mood === "hurt") navigator.vibrate?.(30);
  };
  return (
    <figure className="flex-1 min-w-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[56vh]" role="group" aria-label={front ? "Corpo, vista frontal" : "Corpo, vista posterior"}>
        <defs>
          {/* a marcação de dor acompanha o contorno do corpo */}
          <mask id={`${g}-body`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H} style={{ maskType: "alpha" }}>
            <image href={src} width={W} height={H} />
          </mask>
          <filter id={`${g}-glow`} filterUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}><feGaussianBlur stdDeviation="7" /></filter>
        </defs>
        {/* a animação do CSS está em unidades de um corpo com 200 de largura */}
        <g transform={`scale(${W / 200})`}>
          <g key={fx.mood ? fx.n : "idle"} className={fx.mood === "hurt" ? "sz-flinch" : fx.mood === "relief" ? "sz-hop" : undefined}>
            <image href={src} width={200} height={(200 * H) / W} />
          </g>
        </g>
        {hots.map((h, i) => {
          const s = patientSide(front, h.v);
          const r = regions.find((x) => x.id === h.id);
          const on = !!r && (!h.v || !r.side || r.side === "A" || r.side === s);
          const color = typeof r?.intensity === "number" ? painColor(r.intensity) : "#c0392b";
          const title = `${regionLabel(h.id)}${s ? ` (${s === "D" ? "direito" : "esquerdo"})` : ""}`;
          const shape = (props: React.SVGProps<SVGElement>) =>
            h.k === "c" ? <circle cx={h.a[0]} cy={h.a[1]} r={h.a[2]} {...(props as React.SVGProps<SVGCircleElement>)} />
            : h.k === "e" ? <ellipse cx={h.a[0]} cy={h.a[1]} rx={h.a[2]} ry={h.a[3]} {...(props as React.SVGProps<SVGEllipseElement>)} />
            : <line x1={h.a[0]} y1={h.a[1]} x2={h.a[2]} y2={h.a[3]} strokeWidth={h.a[4]} strokeLinecap="round" {...(props as React.SVGProps<SVGLineElement>)} />;
          const paint = (c: string, o: number) => (h.k === "l" ? { stroke: c, strokeOpacity: o, fill: "none" } : { fill: c, fillOpacity: o });
          return (
            <g key={i}
              className={onPick ? "cursor-pointer focus:outline-none [&:hover>.hv]:opacity-100 [&:focus-visible>.hv]:opacity-100" : undefined}
              onClick={onPick ? () => { react(h, on); onPick(h.id, s); } : undefined}
              onKeyDown={onPick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); react(h, on); onPick(h.id, s); } } : undefined}
              tabIndex={onPick ? 0 : undefined} role={onPick ? "button" : undefined} aria-pressed={onPick ? on : undefined} aria-label={title}>
              <title>{title}</title>
              {shape(paint("#3567a3", 0.001))}
              {on && <g mask={`url(#${g}-body)`} pointerEvents="none">
                {shape({ ...paint(color, 0.6), filter: `url(#${g}-glow)` })}
                {shape(paint(color, 0.55))}
              </g>}
              {onPick && !on && <g mask={`url(#${g}-body)`} pointerEvents="none" className="hv opacity-0 transition-opacity">{shape(paint("#3567a3", 0.3))}</g>}
            </g>
          );
        })}
        {fx.mood && <circle key={fx.n} cx={fx.x} cy={fx.y} r={24} fill="none" stroke={fx.mood === "hurt" ? "#c0392b" : "#3d7a52"} strokeWidth={5} className="sz-ping" pointerEvents="none" />}
        <text x="24" y="180" fontSize="30" fontWeight="600" fill="var(--muted)">{front ? "D" : "E"}</text>
        <text x="452" y="180" fontSize="30" fontWeight="600" fill="var(--muted)">{front ? "E" : "D"}</text>
      </svg>
      <figcaption className="text-center text-xs text-muted">{front ? "Frente" : "Costas"}</figcaption>
    </figure>
  );
}

const SexCtx = createContext<"F" | "M" | null>(null);
export function BodySexProvider({ sex, children }: { sex: "F" | "M" | null; children: React.ReactNode }) {
  return <SexCtx.Provider value={sex}>{children}</SexCtx.Provider>;
}

export function BodyMap({ regions, onChange, sex }: { regions: RegionAnswer[]; onChange?: (r: RegionAnswer[]) => void; sex?: Sex | null }) {
  const ctx = useContext(SexCtx);
  const sx: Sex = (sex ?? ctx) === "M" ? "M" : "F";
  const pick = onChange ? (id: string, s?: "D" | "E") => onChange(toggleShape(regions, id, s)) : undefined;
  const [snd, setSnd] = useState(soundOn);
  return (
    <div className="relative">
      <div className="flex gap-2">
        <Figure front regions={regions} onPick={pick} sex={sx} />
        <Figure front={false} regions={regions} onPick={pick} sex={sx} />
      </div>
      {pick && (
        <button type="button" className="absolute top-0 right-0 size-9 grid place-items-center rounded-full bg-card/80 text-muted"
          aria-label={snd ? "Desligar som" : "Ligar som"} onClick={() => { setSound(!snd); setSnd(!snd); }}>
          {snd ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
        </button>
      )}
    </div>
  );
}
