import { requireRole } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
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
  const [summary,categories,...history]=await Promise.all([
    sb.rpc("finance_summary",{p_month:month+"-01"}),
    sb.from("finance_categories").select("code,label,kind,cash_direction").order("label"),
    ...months.map(m=>sb.rpc("finance_summary",{p_month:m+"-01"}))
  ]);
  const hist=[...months.map((m,i)=>({month:m,s:(history[i].data??null) as Summary|null})),{month,s:(summary.data??null) as Summary|null}];
  return <main className="space-y-4">
    <header><p className="text-muted text-xs uppercase tracking-widest">Sara Zorzi • Gestão</p><h1 className="font-serif text-3xl">Meu negócio</h1></header>
    <form className="flex items-end gap-2"><label className="label flex-1">Competência<input className="input mt-1" name="mes" type="month" defaultValue={month}/></label><button className="btn-soft mb-1">Consultar</button></form>
    {summary.error||categories.error||!summary.data ? <section className="card"><p role="alert">Não foi possível carregar o financeiro. Confira a conexão e a instalação da migração financeira.</p></section> : <>
      <FinanceDashboard s={summary.data as Summary} hist={hist}/>
      <YearView sb={sb} month={month}/>
      <Management sb={sb} today={today} month={month} s={summary.data as Summary} categories={categories.data??[]}/>
      <FinanceForms categories={categories.data??[]} entries={(summary.data as Summary).entries} today={today} month={month}/>
      <section className="card space-y-3"><h2 className="font-serif text-xl">Lançamentos</h2>
        {(summary.data as Summary).entries.length===0&&<p className="text-muted text-sm">Ainda não há lançamentos nesta competência.</p>}
        {(summary.data as Summary).entries.map(e=><div key={e.id} className="border-b border-line pb-2"><p className="font-medium">{e.description}</p><p className="text-muted text-xs">{e.label} • Vencimento: {e.due_on.split("-").reverse().join("/")}</p><p className="text-sm">{e.cash_direction===0?"Sem efeito em caixa":e.settled===e.amount_cents?"Liquidado":e.settled>0?"Parcialmente liquidado":e.due_on<today?"Vencido":"Pendente"}</p></div>)}
        {(summary.data as Summary).entry_count>100&&<p className="text-muted text-xs">Exibindo os primeiros 100 lançamentos. Os totais incluem todos os registros.</p>}
      </section>
    </>}
  </main>;
}
