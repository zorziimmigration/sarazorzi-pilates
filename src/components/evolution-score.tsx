import { BodyMap } from "@/components/body-map";
import { PROGRESS } from "@/components/pain-input";
import { painColor, type RegionAnswer } from "@/lib/intake";
import { shortDate } from "@/lib/format";

type Evo = { session_date: string; pain_before: number | null; pain_after: number | null; progress?: string | null; pain_regions?: RegionAnswer[] | null };

/** Grau de evolução: compara a dor inicial com a mais recente. Não é diagnóstico. */
export function EvolutionScore({ initialPain, initialRegions, evolutions }: { initialPain: number | null; initialRegions: RegionAnswer[]; evolutions: Evo[] }) {
  const chrono = [...evolutions].reverse();
  const first = chrono.find((e) => e.pain_before != null);
  const start = initialPain ?? first?.pain_before ?? null;
  const last = [...evolutions].find((e) => e.pain_after != null || e.pain_before != null);
  const now = last ? last.pain_after ?? last.pain_before : null;
  if (start == null || now == null || evolutions.length === 0) return null;
  const pct = start > 0 ? Math.round(((start - now) / start) * 100) : now === 0 ? 0 : -100;
  const grade = pct >= 70 ? ["Excelente evolução", "#1e8449"] : pct >= 40 ? ["Boa evolução", "#3d7a52"] : pct >= 10 ? ["Evolução leve", "#5c7d22"]
    : pct > -10 ? ["Estável", "#a8741a"] : ["Atenção: dor aumentou", "#c0392b"];
  const tally = PROGRESS.map(([id, l, e, c]) => ({ l, e, c, n: evolutions.filter((x) => x.progress === id).length })).filter((x) => x.n);
  const lastMap = evolutions.find((e) => e.pain_regions && e.pain_regions.length)?.pain_regions ?? null;
  return (
    <section className="card space-y-4 break-inside-avoid" aria-label="Grau de evolução">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="font-serif text-2xl">Grau de evolução</h2>
        <span className="rounded-full px-3 py-1 text-sm font-semibold text-white" style={{ background: grade[1] }}>{grade[0]}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-brand-soft px-2 py-3"><p className="text-xs text-muted">Dor no início</p><p className="font-serif text-4xl leading-tight" style={{ color: painColor(start) }}>{start}</p></div>
        <div className="rounded-2xl bg-brand-soft px-2 py-3"><p className="text-xs text-muted">Dor agora</p><p className="font-serif text-4xl leading-tight" style={{ color: painColor(now) }}>{now}</p></div>
        <div className="rounded-2xl bg-brand-soft px-2 py-3"><p className="text-xs text-muted">Melhora</p><p className="font-serif text-4xl leading-tight" style={{ color: grade[1] }}>{pct > 0 ? `${pct}%` : pct === 0 ? "0%" : `${pct}%`}</p></div>
      </div>
      <div className="h-2 rounded-full bg-brand-soft overflow-hidden" aria-hidden>
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(4, Math.min(100, pct))}%`, background: grade[1] }} />
      </div>
      <p className="text-xs text-muted">{evolutions.length} sessões registradas{last ? ` · última em ${shortDate(last.session_date)}` : ""}</p>
      {tally.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tally.map((t) => <span key={t.l} className="rounded-full border border-line px-3 py-1 text-xs">{t.l}: <b>{t.n}</b></span>)}
        </div>
      )}
      {initialRegions.length > 0 && lastMap && (
        <div className="grid grid-cols-2 gap-2">
          <div><p className="text-xs text-muted text-center">Início</p><BodyMap regions={initialRegions} /></div>
          <div><p className="text-xs text-muted text-center">Última sessão</p><BodyMap regions={lastMap} /></div>
        </div>
      )}
    </section>
  );
}
