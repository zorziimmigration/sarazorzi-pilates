import Link from "next/link";
import { ChevronLeft, ChevronRight, FileBarChart } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Pill } from "@/components/ui";
import { addDays, brl, monthYear, todayISO } from "@/lib/format";
import { PAY_STATUS } from "@/lib/studio";
import { ReportTools } from "./tools";

type Totals = Record<"aulas" | "presencas" | "faltas" | "avisadas" | "fora_prazo" | "reposicoes" | "a_realizar" | "devido" | "pago", number>;
export type ReportRow = Totals & { id: string; nome: string; pagamento: string | null };

export default async function Relatorio({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { sb } = await requireRole("master");
  const q = (await searchParams).m;
  const m = (q && /^\d{4}-(0[1-9]|1[0-2])$/.test(q) ? q : todayISO().slice(0, 7)) + "-01";
  const { data, error } = await sb.rpc("monthly_report", { p_month: m });
  const r = data as { alunos: ReportRow[]; totais: Totals } | null;
  const prev = addDays(m, -1).slice(0, 7), next = addDays(m, 32).slice(0, 7);
  const label = monthYear(m).replace(/^./, (x) => x.toUpperCase());
  const done = r ? r.totais.presencas + r.totais.faltas : 0;
  return (
    <div className="space-y-6">
      <PageHeader title="Relatório mensal" />
      <div className="flex items-center justify-between print:justify-center"><Link className="btn-soft size-12 px-0 print:hidden" aria-label="Mês anterior" href={`?m=${prev}`}><ChevronLeft size={20} /></Link><p className="font-serif text-2xl">{label}</p><Link className="btn-soft size-12 px-0 print:hidden" aria-label="Próximo mês" href={`?m=${next}`}><ChevronRight size={20} /></Link></div>
      {error || !r ? <p role="alert" className="card">Não foi possível montar o relatório. Tente novamente.</p> : r.alunos.length === 0 ? <EmptyState icon={<FileBarChart />} title="Sem movimento neste mês" /> : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi l="Aulas de alunos" n={r.totais.aulas} s={r.totais.a_realizar ? `${r.totais.a_realizar} a realizar` : "mês completo"} /><Kpi l="Presenças" n={r.totais.presencas} s={done ? `${Math.round((r.totais.presencas / done) * 100)}% de frequência` : "sem registros"} />
            <Kpi l="Faltas" n={r.totais.faltas + r.totais.avisadas + r.totais.fora_prazo} s={`${r.totais.faltas} sem aviso`} /><Kpi l="Reposições" n={r.totais.reposicoes} s="agendadas ou feitas" />
          </dl>
          <section className="card flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-muted">Mensalidades recebidas</p><p className="font-serif text-4xl">{brl(r.totais.pago)}</p></div><p className="text-sm text-muted">de {brl(r.totais.devido)}{r.totais.devido > r.totais.pago && `, faltam ${brl(r.totais.devido - r.totais.pago)}`}</p></section>
          <ReportTools rows={r.alunos} month={m.slice(0, 7)} />
          <div className="card overflow-x-auto p-0" tabIndex={0} role="region" aria-label="Resumo por aluno, role para os lados">
            <table className="w-full min-w-[40rem] text-sm">
              <thead><tr className="border-b border-line text-left text-muted"><th className="px-5 py-3 font-medium">Aluno</th>{["Presenças", "Faltas", "Avisadas", "Fora do prazo", "Reposições"].map((h) => <th key={h} className="px-2 py-3 text-center font-medium">{h}</th>)}<th className="px-5 py-3 text-right font-medium">Mensalidade</th></tr></thead>
              <tbody className="divide-y divide-line">{r.alunos.map((a) => <tr key={a.id}><th scope="row" className="px-5 py-3 text-left font-medium"><Link href={`/master/alunos/${a.id}`}>{a.nome}</Link></th>{[a.presencas, a.faltas, a.avisadas, a.fora_prazo, a.reposicoes].map((n, i) => <td key={i} className={`px-2 py-3 text-center ${n ? "" : "text-muted/50"}`}>{n}</td>)}<td className="px-5 py-3 text-right">{a.pagamento ? <Pill tone={PAY_STATUS[a.pagamento].tone}>{PAY_STATUS[a.pagamento].label}</Pill> : <span className="text-muted">Não lançada</span>}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
function Kpi({ l, n, s }: { l: string; n: number; s: string }) {
  return <div className="card"><dt className="text-sm text-muted">{l}</dt><dd><span className="mt-1 block font-serif text-4xl leading-none">{n}</span><span className="mt-1.5 block text-xs text-muted">{s}</span></dd></div>;
}
