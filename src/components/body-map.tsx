"use client";
import { createContext, useContext, useEffect, useId, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { playOuch, setSound, soundOn } from "@/lib/ouch";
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

type Mood = "hurt" | "relief" | null;
export type Sex = "F" | "M";
function Body({ front, g, mood, sex }: { front: boolean; g: string; mood: Mood; sex: Sex }) {
  const male = sex === "M";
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
      {/* orelhas e cabeça */}
      <ellipse cx={79.5} cy={38} rx={3.5} ry={6} fill={skin} stroke="#b98a70" strokeWidth={0.6} />
      <ellipse cx={120.5} cy={38} rx={3.5} ry={6} fill={skin} stroke="#b98a70" strokeWidth={0.6} />
      <ellipse cx={100} cy={36} rx={20} ry={25.5} fill={skin} stroke="#b98a70" strokeWidth={0.8} />
      {/* roupa de treino: top e bermuda */}
      {!male && <>
        <path d="M72,96 C80,92 90,96 100,100 C110,96 120,92 128,96 C128,118 125,138 123,150 C110,154 90,154 77,150 C75,138 72,118 72,96 Z" fill="#1f3b63" />
        <path d="M73,96 C82,93 92,97 100,101 C108,97 118,93 127,96" fill="none" stroke="#c9a24a" strokeWidth={1.4} />
      </>}
      {male && front && (
        <g fill="none" stroke="#8a5a44" strokeOpacity={0.32} strokeWidth={1} strokeLinecap="round">
          <path d="M76,100 Q86,122 99,116 M124,100 Q114,122 101,116" />
          <path d="M100,104 L100,170" />
          <path d="M89,132 Q100,135 111,132 M90,146 Q100,149 110,146" />
          <circle cx={88} cy={112} r={1.2} fill="#9b5a4a" stroke="none" /><circle cx={112} cy={112} r={1.2} fill="#9b5a4a" stroke="none" />
        </g>
      )}
      <path d="M75,176 C90,180 110,180 125,176 C127,190 129,202 128,214 L129,252 L104,252 L100,222 L96,252 L71,252 L72,214 C71,202 73,190 75,176 Z" fill="#1f3b63" />
      <path d="M75,177 C90,181 110,181 125,177" fill="none" stroke="#c9a24a" strokeWidth={1.4} />
      {/* cabelo */}
      {male ? (
        front
          ? <path d="M79,32 C78,14 92,8 100,9 C112,8 123,15 121,32 C118,24 112,20 100,21 C89,20 82,24 79,32 Z" fill="#3b2a20" />
          : <path d="M79,38 C76,14 92,8 100,9 C112,8 125,15 121,38 C118,45 110,48 100,48 C90,48 82,45 79,38 Z" fill="#3b2a20" />
      ) : front ? (
        <path d="M79,40 C76,14 92,6 100,8 C112,6 125,15 121,40 C119,30 116,22 108,19 C100,25 88,24 84,22 C81,27 80,33 79,40 Z" fill="#5b3a29" />
      ) : (
        <>
          <path d="M79,42 C75,14 92,6 100,8 C112,6 126,15 121,42 C120,52 114,58 100,59 C86,58 80,52 79,42 Z" fill="#5b3a29" />
          <ellipse cx={100} cy={10} rx={8} ry={6} fill="#4a2e20" />
        </>
      )}
      {front && <Face mood={mood} />}
      {front ? (
        <g {...hint}>
          <path d="M80,84 Q90,88 99,84 M120,84 Q110,88 101,84" />
          <path d="M100,154 L100,176" />
          <path d="M90,160 Q100,163 110,160" />
          <circle cx={100} cy={176} r={1.4} />

          

        </g>
      ) : (
        <g {...hint}>
          <path d="M100,80 L100,196" strokeDasharray="2 3" />
          {sides((x) => <path d={`M${x(76)},96 Q${x(84)},120 ${x(96)},126`} />)}
          <path d="M80,162 Q100,168 120,162" />
          {sides((x) => <path d={`M${x(80)},301 Q${x(86)},304 ${x(92)},301`} />)}

        </g>
      )}
    </g>
  );
}

function Face({ mood }: { mood: Mood }) {
  const ink = "#4a2e20";
  if (mood === "hurt") return (
    <g stroke={ink} strokeWidth={1.3} fill="none" strokeLinecap="round">
      <path d="M87,30 L94,33 M113,30 L106,33" />
      <path d="M88,37 L93,39 L88,41 M112,37 L107,39 L112,41" />
      <ellipse cx={100} cy={51} rx={3.6} ry={2.6} fill="#8a3b2e" stroke="none" />
    </g>
  );
  return (
    <g stroke={ink} strokeWidth={1.1} fill="none" strokeLinecap="round">
      <path d="M87,32 Q91,30 95,32 M105,32 Q109,30 113,32" />
      {mood === "relief"
        ? <path d="M88,38 Q91,36 94,38 M106,38 Q109,36 112,38" />
        : <><ellipse cx={91} cy={38} rx={1.8} ry={2.1} fill={ink} stroke="none" /><ellipse cx={109} cy={38} rx={1.8} ry={2.1} fill={ink} stroke="none" /></>}
      <path d="M100,40 Q98.5,45 100.5,46" strokeOpacity={0.5} />
      <path d={mood === "relief" ? "M93,50 Q100,56 107,50" : "M95,51 Q100,53.5 105,51"} stroke="#9b5a4a" />
    </g>
  );
}

function Figure({ front, regions, onPick, sex }: { front: boolean; regions: RegionAnswer[]; onPick?: (id: string, s?: "D" | "E") => void; sex: Sex }) {
  const g = useId().replace(/:/g, "");
  const hots = front ? FRONT : BACK;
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
      <svg viewBox="0 0 200 415" className="w-full h-auto max-h-[56vh]" role="group" aria-label={front ? "Corpo, vista frontal" : "Corpo, vista posterior"}>
        <defs>
          <linearGradient id={`${g}-skin`} x1="0" x2="1" y1="0" y2="0" gradientUnits="objectBoundingBox">
            <stop offset="0" stopColor="#e2b9a0" /><stop offset=".45" stopColor="#f6dccb" /><stop offset="1" stopColor="#dcae93" />
          </linearGradient>
          <filter id={`${g}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" /></filter>
        </defs>
        <g key={fx.mood ? fx.n : "idle"} className={fx.mood === "hurt" ? "sz-flinch" : fx.mood === "relief" ? "sz-hop" : undefined}>
          <Body front={front} g={g} mood={fx.mood} sex={sex} />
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
              {on && shape({ ...paint(color, 0.55), filter: `url(#${g}-glow)` })}
              {shape({ ...paint(on ? color : "#3567a3", on ? 0.7 : 0.001) })}
              {onPick && !on && shape({ ...paint("#3567a3", 0.22), className: "hv opacity-0 transition-opacity" })}
            </g>
          );
        })}
        {fx.mood && <circle key={fx.n} cx={fx.x} cy={fx.y} r={9} fill="none" stroke={fx.mood === "hurt" ? "#c0392b" : "#3d7a52"} strokeWidth={2} className="sz-ping" pointerEvents="none" />}
        <text x="10" y="74" fontSize="12" fontWeight="600" fill="var(--muted)">{front ? "D" : "E"}</text>
        <text x="182" y="74" fontSize="12" fontWeight="600" fill="var(--muted)">{front ? "E" : "D"}</text>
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
