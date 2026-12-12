"use client";
import { useActionState } from "react";
import { financeAction } from "./actions";
import { brl } from "@/lib/format";

export type Category = {code:string;label:string;kind:string;cash_direction:number};
export type Entry = {id:string;description:string;label:string;amount_cents:number;settled:number;due_on:string;cash_direction:number;category_code:string};
export type Summary = {gross:number;deductions:number;direct_cost:number;operating_expense:number;depreciation:number;financial_income:number;financial_expense:number;profit_tax:number;owner_salary:number;fee_expected:number;fee_received:number;fee_overdue:number;cash_in:number;cash_out:number;entry_count:number;entries:Entry[];categories:{category_code:string;label:string;kind:string;total:number}[]};

function ActionForm({children,button,action}:{children?:React.ReactNode;button:string;action:string}) {
  const [state,submit,pending] = useActionState(financeAction,{});
  return <form action={submit} className="space-y-3">
    <input type="hidden" name="action" value={action}/>
    {children}
    <button className="btn-primary w-full" disabled={pending}>{pending?"Salvando...":button}</button>
    {state.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
    {state.ok && <p role="status" className="text-ok text-sm">{state.ok}</p>}
  </form>;
}
export function FinanceForms({categories,entries,today,month}:{categories:Category[];entries:Entry[];today:string;month:string}) {
  return <div className="space-y-3">
    <details className="card" open><summary className="cursor-pointer font-semibold">Gerar mensalidades</summary>
      <p className="text-muted text-sm my-3">Gera as cobranças dos alunos ativos para o mês atual, sem duplicar registros.</p>
      <ActionForm action="generate" button="Gerar mensalidades do mês atual"/>
    </details>
    <details className="card"><summary className="cursor-pointer font-semibold">Novo lançamento</summary>
      <div className="mt-4"><ActionForm action="entry" button="Salvar lançamento">
        <label className="label">Categoria<select className="input mt-1" name="category" required defaultValue=""><option value="" disabled>Selecione</option>{categories.filter(c=>c.code!=="monthly_fee").map(c=><option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
        <label className="label">Descrição<input className="input mt-1" name="description" required maxLength={200} placeholder="Ex.: compra de café"/></label>
        <label className="label">Valor em reais<input className="input mt-1" name="amount" inputMode="decimal" placeholder="134,00" required/></label>
        <label className="label">Competência<input className="input mt-1" type="date" name="competence" defaultValue={month+"-01"} required/></label>
        <label className="label">Vencimento<input className="input mt-1" type="date" name="due" defaultValue={today} required/></label>
      </ActionForm></div>
    </details>
    <details className="card"><summary className="cursor-pointer font-semibold">Registrar recebimento ou pagamento</summary>
      <div className="mt-4"><ActionForm action="settle" button="Confirmar movimentação">
        <label className="label">Lançamento<select name="entry" className="input mt-1" required defaultValue=""><option value="" disabled>Selecione</option>{entries.filter(e=>e.cash_direction!==0&&e.amount_cents>e.settled).map(e=><option key={e.id} value={e.id}>{e.description} — {brl(e.amount_cents-e.settled)}</option>)}</select></label>
        <label className="label">Valor em reais<input className="input mt-1" name="amount" inputMode="decimal" required placeholder="350,00"/></label>
        <label className="label">Data efetiva<input className="input mt-1" name="paid_on" type="date" required defaultValue={today} max={today}/></label>
        <label className="label">Forma de pagamento<select className="input mt-1" name="method"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
      </ActionForm></div>
    </details>
  </div>;
}
export function FinanceDashboard({s}:{s:Summary}) {
  const [hidden,toggle]=useActionState(async (prev:boolean)=>!prev,false);
  const net=s.gross-s.deductions, grossProfit=net-s.direct_cost, ebitda=grossProfit-s.operating_expense;
  const operational=ebitda-s.depreciation, beforeTax=operational+s.financial_income-s.financial_expense, profit=beforeTax-s.profit_tax;
  const money=(n:number)=>hidden?"••••••":brl(n);
  const lines:[string,number,boolean][]=[
    ["Receita bruta",s.gross,true],["Deduções",-s.deductions,false],["Receita líquida",net,true],["Custos diretos",-s.direct_cost,false],["Lucro bruto",grossProfit,true],["Despesas operacionais",-s.operating_expense,false],["EBITDA",ebitda,true],["Depreciação",-s.depreciation,false],["Resultado operacional",operational,true],["Receitas financeiras",s.financial_income,false],["Despesas financeiras",-s.financial_expense,false],["Antes dos tributos sobre lucro",beforeTax,true],["Tributos sobre lucro",-s.profit_tax,false],["Lucro líquido",profit,true]
  ];
  return <div className="space-y-4">
    <section className="rounded-3xl bg-brand text-brand-ink p-5 space-y-2"><div className="flex justify-between items-center"><span className="text-sm">Lucro líquido do mês</span><form action={toggle}><button type="submit" className="text-sm underline">{hidden?"Mostrar":"Ocultar"}</button></form></div><p className="font-serif text-4xl">{money(profit)}</p><p className="text-sm">Margem sobre receita líquida: {hidden?"•••":net>0?(profit/net*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"—"}</p></section>
    <div className="grid grid-cols-2 gap-3">{[["Faturamento",s.gross],["Pró-labore",s.owner_salary],["Mensalidades a receber",s.fee_expected-s.fee_received],["Mensalidades vencidas",s.fee_overdue]].map(([label,value])=><div className="card" key={String(label)}><p className="text-muted text-sm">{label}</p><p className="font-semibold text-lg">{money(Number(value))}</p></div>)}</div>
    <section className="card space-y-3"><h2 className="font-serif text-xl">DRE gerencial</h2><p className="text-muted text-xs">Regime de competência • valores lançados, não necessariamente recebidos.</p>{lines.map(([label,value,strong])=><div className={"flex justify-between gap-3 border-b border-line pb-2 text-sm "+(strong?"font-semibold":"")} key={label}><span>{label}</span><span className="whitespace-nowrap tabular-nums">{money(value)}</span></div>)}</section>
    <section className="card space-y-3"><h2 className="font-serif text-xl">Movimentação de caixa do mês</h2><p className="text-muted text-xs">Regime de caixa • somente liquidações efetivas; não inclui saldo inicial.</p>{[["Entradas",s.cash_in],["Saídas",s.cash_out],["Variação de caixa",s.cash_in-s.cash_out]].map(([label,value])=><div key={String(label)} className="flex justify-between text-sm"><span>{label}</span><strong>{money(Number(value))}</strong></div>)}</section>
    {!hidden&&<section className="card space-y-3"><h2 className="font-serif text-xl">Despesas por categoria</h2>{s.categories.filter(c=>["deduction","direct_cost","operating_expense","depreciation","financial_expense","profit_tax"].includes(c.kind)).map(c=><div key={c.category_code}><div className="flex justify-between text-sm gap-2"><span>{c.label}</span><span>{money(c.total)}</span></div><progress aria-label={c.label} className="w-full h-2 accent-brand" value={c.total} max={Math.max(1,s.deductions+s.direct_cost+s.operating_expense+s.depreciation+s.financial_expense+s.profit_tax)}/></div>)}</section>}
  </div>;
}
