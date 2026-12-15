import { shortDate } from "@/lib/format";

export function PainChart({ evolutions, title = "Dor ao longo das sessões" }: { evolutions: { session_date: string; pain_before: number | null; pain_after: number | null }[]; title?: string }) {
  const pts = [...evolutions].reverse().filter((e) => e.pain_after != null || e.pain_before != null).slice(-20);
  if (pts.length < 2) return null;
  const W = 320, H = 120, P = 18;
  const x = (i: number) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = (v: number) => H - P - (v * (H - 2 * P)) / 10;
  const line = (k: "pain_before" | "pain_after") => pts.map((p, i) => p[k] != null ? `${x(i)},${y(p[k]!)}` : null).filter(Boolean).join(" ");
  return (
    <section className="card break-inside-avoid">
      <h2 className="font-semibold mb-2">{title}</h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={pts.map((p) => `${shortDate(p.session_date)}: ${p.pain_before ?? "?"} para ${p.pain_after ?? "?"}`).join("; ")}>
        {[0, 5, 10].map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".12" /><text x={2} y={y(v) + 3} fontSize="8" fill="currentColor" opacity=".5">{v}</text></g>)}
        <polyline points={line("pain_before")} fill="none" stroke="#c9a24a" strokeWidth="2" strokeDasharray="4 3" />
        <polyline points={line("pain_after")} fill="none" stroke="#3567a3" strokeWidth="2.5" />
        {pts.map((p, i) => p.pain_after != null && <circle key={i} cx={x(i)} cy={y(p.pain_after)} r="3" fill="#3567a3" />)}
      </svg>
      <p className="text-xs text-muted mt-1"><span className="text-[#3567a3]">━</span> depois da aula · <span className="text-[#c9a24a]">┅</span> antes · escala 0 a 10</p>
    </section>
  );
}
