"use client";
import { useId } from "react";
import { isSided, painColor, regionLabel, type RegionAnswer, type Side } from "@/lib/intake";

// Silhueta anatômica (manequim) em viewBox 200x415. Lado "L" = esquerda da tela.
type Seg = [number, number, number, number, number, number]; // cubic: c1x c1y c2x c2y x y
const TORSO_START: [number, number] = [100, 76];
const TORSO_LEFT: Seg[] = [
  [88, 76, 72, 80, 62, 86], [53, 92, 55, 106, 66, 114], [71, 132, 79, 148, 78, 166],
  [76, 180, 70, 194, 72, 208], [80, 217, 94, 219, 100, 217],
];
function mirrorPath(start: [number, number], segs: Seg[]) {
  const m = (x: number) => 200 - x;
  let d = `M${start[0]},${start[1]}`;
  for (const s of segs) d += ` C${s.join(",")}`;
  const pts: [number, number][] = [start, ...segs.map((s) => [s[4], s[5]] as [number, number])];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], p0 = pts[i];
    d += ` C${m(s[2])},${s[3]},${m(s[0])},${s[1]},${m(p0[0])},${p0[1]}`;
  }
  return d + "Z";
}
const TORSO = mirrorPath(TORSO_START, TORSO_LEFT);

type Hot = { id: string; v?: "L" | "R"; k: "c" | "e" | "l"; a: number[] };
// c=[cx,cy,r] e=[cx,cy,rx,ry] l=[x1,y1,x2,y2,width]
function pair(id: string, k: Hot["k"], a: number[]): Hot[] {
  const m = [...a];
  m[0] = 200 - a[0];
  if (k === "l") m[2] = 200 - a[2];
  return [{ id, v: "L", k, a }, { id, v: "R", k, a: m }];
}
const LIMBS: Hot[] = [
  ...pair("ombros", "c", [64, 93, 12]),
  ...pair("bracos", "l", [60, 106, 53, 146, 13]),
  ...pair("bracos", "l", [48, 172, 42, 204, 10]),
  ...pair("cotovelos", "c", [51, 159, 8]),
  ...pair("punhos_maos", "e", [40, 229, 8, 14]),
  ...pair("coxas", "l", [86, 224, 86, 282, 21]),
  ...pair("joelhos", "c", [86, 298, 10]),
  ...pair("tornozelos", "c", [87, 378, 6]),
  ...pair("pes", "e", [87, 395, 8, 10]),
];
const FRONT: Hot[] = [
  { id: "cabeca", k: "e", a: [100, 36, 20, 25] },
  { id: "pescoco", k: "l", a: [100, 62, 100, 76, 16] },
  ...pair("quadril", "e", [83, 197, 13, 12]),
  ...LIMBS,
];
const BACK: Hot[] = [
  { id: "cabeca", k: "e", a: [100, 36, 20, 25] },
  { id: "cervical", k: "l", a: [100, 62, 100, 80, 15] },
  { id: "toracica", k: "l", a: [100, 90, 100, 140, 24] },
  { id: "lombar", k: "l", a: [100, 150, 100, 182, 26] },
  ...pair("gluteos", "e", [86, 204, 15, 14]),
  ...pair("panturrilhas", "l", [86, 314, 87, 360, 16]),
  ...LIMBS,
];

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

function Body({ front, g }: { front: boolean; g: string }) {
  const skin = `url(#${g}-skin)`;
  const sides = (f: (x: (n: number) => number) => React.ReactNode) => <>{f((n) => n)}{f((n) => 200 - n)}</>;
  const hint = { fill: "none", stroke: "#8a5a44", strokeOpacity: 0.28, strokeWidth: 1, strokeLinecap: "round" as const };
  return (
    <g>
      {/* membros (lado esquerdo da tela, espelhado para o outro lado) */}
      {[0, 1].map((k) => (
        <g key={k} transform={k ? "matrix(-1 0 0 1 200 0)" : undefined} fill={skin} stroke="#b98a70" strokeWidth={0.8}>
          <path d="M72,204 C69,240 73,272 77,297 L95,297 C97,270 100,240 100,214 Z" />
          <path d="M77,300 C70,322 74,352 81,379 L93,379 C96,352 99,322 95,300 Z" />
          <ellipse cx={86} cy={298} rx={10} ry={8} />
          <ellipse cx={87} cy={394} rx={8.5} ry={11} />
          <path d="M57,88 C49,110 45,135 44,158 L58,160 C60,136 66,114 71,100 Z" />
          <path d="M44,158 C40,180 37,200 36,214 L46,216 C48,200 53,180 58,160 Z" />
          <ellipse cx={51} cy={159} rx={7.5} ry={6} />
          <ellipse cx={40} cy={229} rx={7.5} ry={14} />
        </g>
      ))}
      {/* tronco, pescoço e cabeça */}
      <path d={TORSO} fill={skin} stroke="#b98a70" strokeWidth={0.8} />
      <rect x={91} y={54} width={18} height={26} rx={7} fill={skin} />
      <ellipse cx={100} cy={36} rx={20} ry={25.5} fill={skin} stroke="#b98a70" strokeWidth={0.8} />
      {front ? (
        <g {...hint}>
          <path d="M80,84 Q90,88 99,84 M120,84 Q110,88 101,84" />
          <path d="M76,100 Q86,122 100,116 Q114,122 124,100" />
          <path d="M100,118 L100,186" />
          <path d="M88,134 Q100,137 112,134 M89,150 Q100,153 111,150 M90,166 Q100,169 110,166" />
          <circle cx={100} cy={176} r={1.4} />
          <path d="M80,190 Q90,206 100,212 Q110,206 120,190" />
          
          <path d="M93,48 Q100,52 107,48" strokeOpacity={0.18} />
        </g>
      ) : (
        <g {...hint}>
          <path d="M100,80 L100,196" strokeDasharray="2 3" />
          {sides((x) => <path d={`M${x(76)},96 Q${x(84)},120 ${x(96)},126`} />)}
          <path d="M80,160 Q100,168 120,160" />
          <path d="M100,196 L100,214 M84,212 Q92,218 100,214 Q108,218 116,212" />
          {sides((x) => <path d={`M${x(80)},301 Q${x(86)},304 ${x(92)},301`} />)}
          <path d="M84,24 Q100,14 116,24" strokeOpacity={0.18} />
        </g>
      )}
    </g>
  );
}

function Figure({ front, regions, onPick }: { front: boolean; regions: RegionAnswer[]; onPick?: (id: string, s?: "D" | "E") => void }) {
  const g = useId().replace(/:/g, "");
  const hots = front ? FRONT : BACK;
  return (
    <figure className="flex-1 min-w-0">
      <svg viewBox="0 0 200 415" className="w-full h-auto max-h-[56vh]" role="group" aria-label={front ? "Corpo, vista frontal" : "Corpo, vista posterior"}>
        <defs>
          <linearGradient id={`${g}-skin`} x1="0" x2="1" y1="0" y2="0" gradientUnits="objectBoundingBox">
            <stop offset="0" stopColor="#e2b9a0" /><stop offset=".45" stopColor="#f6dccb" /><stop offset="1" stopColor="#dcae93" />
          </linearGradient>
          <filter id={`${g}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" /></filter>
        </defs>
        <Body front={front} g={g} />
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
              onClick={onPick ? () => onPick(h.id, s) : undefined}
              onKeyDown={onPick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(h.id, s); } } : undefined}
              tabIndex={onPick ? 0 : undefined} role={onPick ? "button" : undefined} aria-pressed={onPick ? on : undefined} aria-label={title}>
              <title>{title}</title>
              {on && shape({ ...paint(color, 0.55), filter: `url(#${g}-glow)` })}
              {shape({ ...paint(on ? color : "#3567a3", on ? 0.7 : 0.001) })}
              {onPick && !on && shape({ ...paint("#3567a3", 0.22), className: "hv opacity-0 transition-opacity" })}
            </g>
          );
        })}
        <text x="10" y="74" fontSize="12" fontWeight="600" fill="var(--muted)">{front ? "D" : "E"}</text>
        <text x="182" y="74" fontSize="12" fontWeight="600" fill="var(--muted)">{front ? "E" : "D"}</text>
      </svg>
      <figcaption className="text-center text-xs text-muted">{front ? "Frente" : "Costas"}</figcaption>
    </figure>
  );
}

export function BodyMap({ regions, onChange }: { regions: RegionAnswer[]; onChange?: (r: RegionAnswer[]) => void }) {
  const pick = onChange ? (id: string, s?: "D" | "E") => onChange(toggleShape(regions, id, s)) : undefined;
  return (
    <div className="flex gap-2">
      <Figure front regions={regions} onPick={pick} />
      <Figure front={false} regions={regions} onPick={pick} />
    </div>
  );
}
