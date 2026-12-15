"use client";
import { isSided, painColor, regionLabel, type RegionAnswer, type Side } from "@/lib/intake";

type Shape = { id: string; v?: "L" | "R"; el: "c" | "e" | "r"; a: number[] };
// a: c=[cx,cy,r] e=[cx,cy,rx,ry] r=[x,y,w,h]
const limbs = (front: boolean): Shape[] => {
  const pair = (id: string, el: Shape["el"], a: number[]): Shape[] => {
    const m = [...a];
    if (el === "r") m[0] = 200 - a[0] - a[2]; else m[0] = 200 - a[0];
    return [{ id, v: "L", el, a }, { id, v: "R", el, a: m }];
  };
  return [
    ...pair("ombros", "c", [60, 92, 14]),
    ...pair("bracos", "r", [38, 104, 18, 50]),
    ...pair("cotovelos", "c", [47, 162, 9]),
    ...pair("bracos", "r", [36, 172, 17, 38]),
    ...pair("punhos_maos", "e", [44, 226, 10, 16]),
    ...pair(front ? "quadril" : "gluteos", "r", [72, 182, 27, 34]),
    ...pair("coxas", "r", [74, 218, 24, 68]),
    ...pair("joelhos", "c", [86, 298, 11]),
    ...(front ? [] : pair("panturrilhas", "r", [77, 311, 18, 58])),
    ...pair("tornozelos", "c", [86, 378, 8]),
    ...pair("pes", "e", [84, 399, 13, 8]),
  ];
};
const FRONT: Shape[] = [
  { id: "cabeca", el: "e", a: [100, 34, 22, 27] },
  { id: "pescoco", el: "r", a: [90, 60, 20, 18] },
  ...limbs(true),
];
const BACK: Shape[] = [
  { id: "cabeca", el: "e", a: [100, 34, 22, 27] },
  { id: "cervical", el: "r", a: [90, 60, 20, 20] },
  { id: "toracica", el: "r", a: [84, 82, 32, 62] },
  { id: "lombar", el: "r", a: [84, 146, 32, 34] },
  ...limbs(false),
];

// Na vista frontal o lado direito do paciente aparece à esquerda da tela.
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

function Figure({ front, regions, onPick }: { front: boolean; regions: RegionAnswer[]; onPick?: (id: string, s?: "D" | "E") => void }) {
  const shapes = front ? FRONT : BACK;
  return (
    <figure className="flex-1 min-w-0">
      <svg viewBox="0 0 200 415" className="w-full h-auto max-h-[52vh]" role="group" aria-label={front ? "Corpo, vista frontal" : "Corpo, vista posterior"}>
        <rect x="70" y="76" width="60" height="110" rx="18" fill="var(--brand-soft)" stroke="var(--line)" />
        <rect x="74" y="300" width="22" height="80" rx="9" fill="var(--brand-soft)" stroke="var(--line)" />
        <rect x="104" y="300" width="22" height="80" rx="9" fill="var(--brand-soft)" stroke="var(--line)" />
        {shapes.map((sh, i) => {
          const s = patientSide(front, sh.v);
          const r = regions.find((x) => x.id === sh.id);
          const on = !!r && (!sh.v || !r.side || r.side === "A" || r.side === s);
          const fill = on ? (typeof r?.intensity === "number" ? painColor(r.intensity) : "var(--accent)") : "var(--card)";
          const title = `${regionLabel(sh.id)}${s ? ` (${s === "D" ? "direito" : "esquerdo"})` : ""}`;
          const common = {
            fill, stroke: on ? "var(--ink)" : "var(--line)", strokeWidth: on ? 1.5 : 1,
            className: onPick ? "cursor-pointer transition-colors hover:opacity-80 focus:outline-none" : undefined,
            onClick: onPick ? () => onPick(sh.id, s) : undefined,
            onKeyDown: onPick ? (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(sh.id, s); } } : undefined,
            tabIndex: onPick ? 0 : undefined, role: onPick ? "button" : undefined, "aria-pressed": onPick ? on : undefined, "aria-label": title,
          };
          return sh.el === "c" ? <circle key={i} cx={sh.a[0]} cy={sh.a[1]} r={sh.a[2]} {...common}><title>{title}</title></circle>
            : sh.el === "e" ? <ellipse key={i} cx={sh.a[0]} cy={sh.a[1]} rx={sh.a[2]} ry={sh.a[3]} {...common}><title>{title}</title></ellipse>
            : <rect key={i} x={sh.a[0]} y={sh.a[1]} width={sh.a[2]} height={sh.a[3]} rx="7" {...common}><title>{title}</title></rect>;
        })}
        <text x="14" y="70" fontSize="13" fill="var(--muted)">{front ? "D" : "E"}</text>
        <text x="178" y="70" fontSize="13" fill="var(--muted)">{front ? "E" : "D"}</text>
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
