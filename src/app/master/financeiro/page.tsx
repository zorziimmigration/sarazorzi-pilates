import { requireRole } from "@/lib/supabase/server";
import { brl, monthYear, todayISO } from "@/lib/format";
import { PageHeader, Pill, SectionTitle } from "@/components/ui";
import { dateTimeBR } from "@/lib/studio";
import { PaymentReports } from "./payment-reports";
import { FinanceTabs } from "./tabs";
import { Management } from "./management";
import { YearView } from "./year";
import { FinanceDashboard, FinanceForms, type Summary } from "./finance-view";

export default async function Financeiro({searchParams}:{searchParams:Promise<{mes?:string}>}) {
  const { sb } = await requireRole("master");
  const today=todayISO();
  const requested=(await searchParams).mes;
  const month=requested&&/^\d{4}-(0[1-9]|1[0-2])$/.test(requested)?requested:today.slice(0,7);
  const prev=(k:number)=>{const [y,m]=month.split("-").map(Number);const d=new Date(Date.UTC(y,m-1-k,1));return d.toISOString().slice(0,7);};
  const months=[5,4,3,2,1].map(prev);
  const [reports,summary,categories,...history]=await Promise.all([
    sb.from("payment_reports").select("id, created_at, clients(full_name, email), finance_entries(competence, amount_cents, finance_settlements(amount_cents))").eq("status","aguardando").order("created_at").limit(50),
    sb.rpc("finance_summary",{p_month:month+"-01"}),
    sb.from("finance_categories").select("code,label,kind,cash_direction").order("label"),
    ...months.map(m=>sb.rpc("finance_summary",{p_month:m+"-01"}))
  ]);
  const hist=[...months.map((m,i)=>({month:m,s:(history[i].data??null) as Summary|null})),{month,s:(summary.data??null) as Summary|null}];
  type Row={id:string;created_at:string;clients:{full_name:string|null;email:string}|null;finance_entries:{competence:string;amount_cents:number;finance_settlements:{amount_cents:number}[]}|null};
  const toCheck=((reports.data??[]) as unknown as Row[]).filter(r=>r.finance_entries).map(r=>{
    const e=r.finance_entries!, due=e.amount_cents-e.finance_settlements.reduce((t,x)=>t+x.amount_cents,0);
    return {id:r.id,name:r.clients?.full_name||r.clients?.email||"Aluno",month:monthYear(e.competence),when:dateTimeBR(r.created_at),due:(due/100).toFixed(2).replace(".",",")};
  });
  return <div className="space-y-6">
    <PageHeader eyebrow="Gestão do estúdio" title="Meu negócio" sub={<span className="block first-letter:uppercase">{monthYear(month+"-01")}</span>}/>
    {toCheck.length>0&&<PaymentReports items={toCheck}/>}
    {summary.error||categories.error||!summary.data ? <section className="card"><p role="alert">Não foi possível carregar o financeiro. Confira a conexão e a instalação da migração financeira.</p></section> : <FinanceTabs
      resumo={<div className="space-y-5">
        <form className="card flex items-end gap-3 py-4"><label className="label mb-0 min-w-0 flex-1">Mês de competência<input className="input mt-1.5" name="mes" type="month" defaultValue={month}/></label><button className="btn-soft">Ver mês</button></form>
        <FinanceDashboard s={summary.data as Summary} hist={hist}/>
      </div>}
      ano={<YearView sb={sb} month={month}/>}
      gestao={<Management sb={sb} today={today} month={month} s={summary.data as Summary} categories={categories.data??[]}/>}
      lancar={<div className="space-y-6">
        <FinanceForms categories={categories.data??[]} entries={(summary.data as Summary).entries} today={today} month={month}/>
        <section><SectionTitle>Lançamentos do mês</SectionTitle>
          {(summary.data as Summary).entries.length===0?<p className="card text-sm text-muted">Ainda não há lançamentos nesta competência.</p>:
          <ul className="card divide-y divide-line p-0">{(summary.data as Summary).entries.map(e=><li key={e.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
            <div className="min-w-0"><p className="font-medium leading-snug">{e.description}</p><p className="mt-0.5 text-sm text-muted">{e.label} · vence {e.due_on.split("-").reverse().join("/")}</p></div>
            <div className="shrink-0 space-y-1.5 text-right"><p className="tabular-nums">{e.cash_direction<0?"− ":""}{brl(e.amount_cents)}</p>
              {e.cash_direction===0?<Pill>Sem efeito em caixa</Pill>:e.settled===e.amount_cents?<Pill tone="ok">Liquidado</Pill>:e.settled>0?<Pill tone="warn">Parcial</Pill>:e.due_on<today?<Pill tone="danger">Vencido</Pill>:<Pill tone="futura">Pendente</Pill>}</div>
          </li>)}</ul>}
          {(summary.data as Summary).entry_count>100&&<p className="mt-2 text-xs text-muted">Exibindo os primeiros 100 lançamentos. Os totais incluem todos os registros.</p>}
        </section>
      </div>}/>}
  </div>;
}
