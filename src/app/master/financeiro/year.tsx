import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brl } from "@/lib/format";

const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
type S = { gross: number; cash_in: number } | null;

export async function YearView({ sb, month }: { sb: SupabaseClient; month: string }) {
  const year = Number(month.slice(0, 4));
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, "0")}`);
  const [fees, ...sums] = await Promise.all([
    sb.from("finance_entries").select("client_id,competence").eq("category_code", "monthly_fee").gte("competence", `${year}-01-01`).lt("competence", `${year + 1}-01-01`),
    ...months.map((m) => sb.rpc("finance_summary", { p_month: m + "-01" })),
  ]);
  const students = months.map((m) => new Set((fees.data ?? []).filter((e) => String(e.competence).startsWith(m)).map((e) => e.client_id)).size);
  const rows = months.map((m, i) => { const s = sums[i].data as S; const g = s?.gross ?? 0; return { m, i, g, rec: s?.cash_in ?? 0, n: students[i], t: students[i] ? Math.round(g / students[i]) : 0 }; });
  const withRev = rows.filter((r) => r.g > 0);
  const total = rows.reduce((a, r) => a + r.g, 0);
  const avg = withRev.length ? Math.round(total / withRev.length) : 0;
  const tick = withRev.filter((r) => r.n > 0);
  const avgTicket = tick.length ? Math.round(tick.reduce((a, r) => a + r.t, 0) / tick.length) : 0;
  const max = Math.max(1, ...rows.map((r) => r.g));
  return <section className="card space-y-3">
    <div className="flex items-center justify-between">
      <Link href={`/master/financeiro?mes=${year - 1}-12`} className="btn h-9 px-3 text-sm" aria-label="Ano anterior">‹</Link>
      <h2 className="font-serif text-xl">Faturamento de {year}</h2>
      <Link href={`/master/financeiro?mes=${year + 1}-01`} className="btn h-9 px-3 text-sm" aria-label="Próximo ano">›</Link>
    </div>
    <p className="font-serif text-4xl text-center">{brl(total)}</p>
    <div className="grid grid-cols-2 gap-2 text-center">
      <div className="rounded-xl bg-brand-soft p-2"><p className="text-xs text-muted">Média mensal</p><p className="font-semibold">{brl(avg)}</p></div>
      <div className="rounded-xl bg-brand-soft p-2"><p className="text-xs text-muted">Ticket médio por aluno</p><p className="font-semibold">{brl(avgTicket)}</p></div>
    </div>
    <p className="text-xs text-muted">Toque em um mês para ver os detalhes dele.</p>
    <div className="space-y-1">{rows.map((r) => <Link key={r.m} href={`/master/financeiro?mes=${r.m}`} className={"flex items-center gap-2 text-xs rounded-lg px-1 py-1 " + (r.m === month ? "bg-brand-soft font-semibold" : "")}>
      <span className="w-8 capitalize">{MES[r.i]}</span>
      <div className="flex-1 h-2.5 rounded-full bg-brand-soft overflow-hidden"><div className="h-full rounded-full bg-[#4382c6]" style={{ width: `${r.g / max * 100}%` }} /></div>
      <span className="w-20 text-right tabular-nums">{brl(r.g)}</span>
      <span className="w-24 text-right text-muted tabular-nums">{r.n ? `${r.n} alunos • ${brl(r.t)}` : "—"}</span>
    </Link>)}</div>
  </section>;
}
