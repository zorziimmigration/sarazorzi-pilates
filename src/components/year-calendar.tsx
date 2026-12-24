import { CLOSURE_KINDS, type Closure } from "@/lib/studio";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const two = (n: number) => String(n).padStart(2, "0");
/** Doze meses com os dias sem aula coloridos por tipo; emendas em aberto aparecem só com contorno. */
export function YearCalendar({ year, today, closures, from = 1 }: { year: number; today: string; closures: Closure[]; from?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {MONTHS.map((name, i) => {
        const m = i + 1;
        if (m < from) return null;
        const lead = (new Date(Date.UTC(year, i, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(year, m, 0)).getUTCDate();
        return (
          <div key={name} className="card p-3.5">
            <p className="mb-2 font-serif text-lg leading-none">{name}</p>
            <div className="grid grid-cols-7 gap-y-0.5 text-center text-[.68rem] leading-none">
              {Array.from({ length: lead }, (_, k) => <span key={"v" + k} />)}
              {Array.from({ length: days }, (_, k) => {
                const iso = `${year}-${two(m)}-${two(k + 1)}`, c = closures.filter((x) => x.starts_on <= iso && x.ends_on >= iso).sort((a, b) => Number(b.blocks) - Number(a.blocks))[0];
                const weekend = (lead + k) % 7 > 4;
                return <span key={iso} title={c?.title} className={`mx-auto grid aspect-square w-full max-w-6 place-items-center rounded-full ${c?.blocks ? `${CLOSURE_KINDS[c.kind].dot} font-semibold text-white` : c ? "font-semibold text-accent ring-1 ring-inset ring-gold" : iso === today ? "bg-brand-soft font-semibold text-brand" : weekend ? "text-muted/50" : ""}`}>{k + 1}</span>;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function ClosureLegend({ closures }: { closures: Closure[] }) {
  const kinds = [...new Set(closures.filter((c) => c.blocks).map((c) => c.kind))];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
      {kinds.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${CLOSURE_KINDS[k].dot}`} aria-hidden />{CLOSURE_KINDS[k].label}</li>)}
      {closures.some((c) => !c.blocks) && <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full ring-1 ring-inset ring-gold" aria-hidden />A confirmar</li>}
    </ul>
  );
}
