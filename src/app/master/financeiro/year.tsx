import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
  return <section className="card space-y-4">
    <div className="flex items-center justify-between">
      <Link href={`/master/financeiro?mes=${year - 1}-12`} className="btn-soft size-11 px-0 text-lg" aria-label="Ano anterior"><ChevronLeft size={19} aria-hidden /></Link>
      <h2 className="text-center font-serif text-2xl">Faturamento de {year}</h2>
      <Link href={`/master/financeiro?mes=${year + 1}-01`} className="btn-soft size-11 px-0 text-lg" aria-label="Próximo ano"><ChevronRight size={19} aria-hidden /></Link>
    </div>
    <p className="font-serif text-5xl leading-tight text-center">{brl(total)}</p>
    <div className="grid grid-cols-2 gap-2 text-center">
      <div className="rounded-2xl bg-brand-soft p-3.5"><p className="text-xs text-muted">Média mensal</p><p className="mt-1 whitespace-nowrap font-serif text-xl leading-tight sm:text-2xl">{brl(avg)}</p></div>
      <div className="rounded-2xl bg-brand-soft p-3.5"><p className="text-xs text-muted">Ticket médio</p><p className="mt-1 whitespace-nowrap font-serif text-xl leading-tight sm:text-2xl">{brl(avgTicket)}</p></div>
    </div>
    <p className="text-xs text-muted">Toque em um mês para ver os detalhes dele.</p>
    <div className="divide-y divide-line">{rows.map((r) => <Link key={r.m} href={`/master/financeiro?mes=${r.m}`} className={"flex items-center gap-3 min-h-12 py-1.5 text-sm " + (r.m === month ? "font-semibold text-brand" : "")}>
      <span className="w-8 capitalize">{MES[r.i]}</span>
      <div className="flex-1 h-2.5 rounded-full bg-brand-soft overflow-hidden"><div className={"h-full rounded-full" + (r.m === month ? " bg-gradient-to-r from-[#c9a352] to-[#ecd59b]" : " bg-brand")} style={{ width: `${r.g / max * 100}%` }} /></div>
      <span className="w-28 text-right tabular-nums">{brl(r.g)}<span className="block text-xs font-normal text-muted">{r.n ? `${r.n} ${r.n === 1 ? "aluno" : "alunos"}` : "sem dados"}</span></span>
    </Link>)}</div>
  </section>;
}
