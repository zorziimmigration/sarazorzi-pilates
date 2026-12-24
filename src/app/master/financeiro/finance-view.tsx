"use client";
import { useActionState, useEffect, useState } from "react";
import { financeAction } from "./actions";
import { brl } from "@/lib/format";

export type Category = {code:string;label:string;kind:string;cash_direction:number};
export type Entry = {id:string;description:string;label:string;amount_cents:number;settled:number;due_on:string;cash_direction:number;category_code:string};
export type Summary = {gross:number;deductions:number;direct_cost:number;operating_expense:number;depreciation:number;financial_income:number;financial_expense:number;profit_tax:number;owner_salary:number;fee_expected:number;fee_received:number;fee_overdue:number;cash_in:number;cash_out:number;entry_count:number;entries:Entry[];categories:{category_code:string;label:string;kind:string;total:number}[]};

export function ActionForm({children,button,action}:{children?:React.ReactNode;button:string;action:string}) {
  const [state,submit,pending] = useActionState(financeAction,{});
  return <form action={submit} className="space-y-3">
    <input type="hidden" name="action" value={action}/>
    {children}
    <button className="btn-primary w-full" disabled={pending}>{pending?"Salvando…":button}</button>
    {state.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
    {state.ok && <p role="status" className="text-ok text-sm">{state.ok}</p>}
  </form>;
}
export function FinanceForms({categories,entries,today,month}:{categories:Category[];entries:Entry[];today:string;month:string}) {
  return <div className="space-y-3">
    <details className="card sz-details py-3.5" open><summary className="font-serif text-xl">Gerar mensalidades</summary>
      <p className="text-muted text-sm my-3">Gera as cobranças dos alunos ativos para o mês atual, sem duplicar registros.</p>
      <ActionForm action="generate" button="Gerar mensalidades do mês atual"/>
    </details>
    <details className="card sz-details py-3.5"><summary className="font-serif text-xl">Novo lançamento</summary>
      <div className="mt-4"><ActionForm action="entry" button="Salvar lançamento">
        <label className="label">Categoria<select className="input mt-1" name="category" required defaultValue=""><option value="" disabled>Selecione</option>{categories.filter(c=>c.code!=="monthly_fee").map(c=><option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
        <label className="label">Descrição<input className="input mt-1" name="description" required maxLength={200} placeholder="Ex.: compra de café"/></label>
        <label className="label">Valor em reais<input className="input mt-1" name="amount" inputMode="decimal" placeholder="134,00" required/></label>
        <label className="label">Competência<input className="input mt-1" type="date" name="competence" defaultValue={month+"-01"} required/></label>
        <label className="label">Vencimento<input className="input mt-1" type="date" name="due" defaultValue={today} required/></label>
      </ActionForm></div>
    </details>
    <details className="card sz-details py-3.5"><summary className="font-serif text-xl">Registrar recebimento ou pagamento</summary>
      <div className="mt-4"><ActionForm action="settle" button="Confirmar movimentação">
        <label className="label">Lançamento<select name="entry" className="input mt-1" required defaultValue=""><option value="" disabled>Selecione</option>{entries.filter(e=>e.cash_direction!==0&&e.amount_cents>e.settled).map(e=><option key={e.id} value={e.id}>{e.description} — {brl(e.amount_cents-e.settled)}</option>)}</select></label>
        <label className="label">Valor em reais<input className="input mt-1" name="amount" inputMode="decimal" required placeholder="350,00"/></label>
        <label className="label">Data efetiva<input className="input mt-1" name="paid_on" type="date" required defaultValue={today} max={today}/></label>
        <label className="label">Forma de pagamento<select className="input mt-1" name="method"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="transferencia">Transferência</option><option value="cartao">Cartão</option><option value="outro">Outro</option></select></label>
      </ActionForm></div>
    </details>
  </div>;
}
const MES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
export function calc(s:Summary){const net=s.gross-s.deductions, grossProfit=net-s.direct_cost, ebitda=grossProfit-s.operating_expense;
  const operational=ebitda-s.depreciation, beforeTax=operational+s.financial_income-s.financial_expense, profit=beforeTax-s.profit_tax;
  const costs=s.deductions+s.direct_cost+s.operating_expense+s.depreciation+s.financial_expense+s.profit_tax;
  return {net,grossProfit,ebitda,operational,beforeTax,profit,costs};}
const pct=(a:number,b:number)=>b?((a-b)/Math.abs(b))*100:null;
const fmtPct=(n:number|null)=>n==null?"—":(n>0?"+":"")+n.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";

function Gauge({value,goal}:{value:number;goal:number}){const r=Math.max(0,Math.min(1,goal>0?value/goal:0));const a=Math.PI*(1-r);
  const x=100+80*Math.cos(a), y=100-80*Math.sin(a);
  return <svg viewBox="0 0 200 115" className="w-full max-w-xs mx-auto"><path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="var(--brand-soft)" strokeWidth="16" strokeLinecap="round"/>
    {r>0&&<path d={`M20 100A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke="url(#gg)" strokeWidth="16" strokeLinecap="round"/>}
    <defs><linearGradient id="gg"><stop offset="0" stopColor="#3567a3"/><stop offset="1" stopColor="#c9a352"/></linearGradient></defs>
    <text x="100" y="88" textAnchor="middle" className="fill-ink" style={{font:"500 40px var(--font-serif-brand)"}}>{Math.round(r*100)}%</text>
    <text x="100" y="108" textAnchor="middle" className="fill-muted" style={{font:"11px var(--font-inter)"}}>da meta atingida</text></svg>;}

function Bars({hist}:{hist:{month:string;s:Summary|null}[]}){const data=hist.map(h=>({m:MES[Number(h.month.slice(5))-1],g:h.s?.gross??0,p:h.s?calc(h.s).profit:0}));
  const max=Math.max(1,...data.map(d=>Math.max(d.g,d.p)));const H=140,bw=14;
  return <svg viewBox={`0 0 ${data.length*56} ${H+24}`} className="w-full" role="img" aria-label={data.map(d=>`${d.m}: faturamento ${brl(d.g)}, lucro ${brl(d.p)}`).join("; ")}><line x1="0" x2={data.length*56} y1={H} y2={H} stroke="var(--line)"/>{data.map((d,i)=>{const x=i*56+10;const hg=d.g/max*H, hp=Math.max(0,d.p)/max*H;
    return <g key={i}><rect x={x} y={H-hg} width={bw} height={hg} rx="4" fill="#3567a3" className="sz-grow"><title>{`Faturamento ${brl(d.g)}`}</title></rect>
      <rect x={x+bw+4} y={H-hp} width={bw} height={hp} rx="4" fill="#c9a352" className="sz-grow"><title>{`Lucro ${brl(d.p)}`}</title></rect>
      <text x={x+bw+2} y={H+16} textAnchor="middle" className="fill-muted" style={{font:"11px var(--font-inter)"}}>{d.m}</text></g>;})}</svg>;}

function Donut({parts}:{parts:{label:string;value:number;color:string}[]}){const tot=parts.reduce((a,p)=>a+Math.max(0,p.value),0);let acc=0;const C=2*Math.PI*42;
  return <div className="flex flex-wrap items-center justify-center gap-6"><svg viewBox="0 0 100 100" className="w-40 shrink-0 -rotate-90"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--brand-soft)" strokeWidth="11"/>
    {tot>0&&parts.map(p=>{const v=Math.max(0,p.value)/tot*C;const el=<circle key={p.label} cx="50" cy="50" r="42" fill="none" stroke={p.color} strokeWidth="11" strokeDasharray={`${v} ${C-v}`} strokeDashoffset={-acc}/>;acc+=v;return el;})}</svg>
    <ul className="min-w-52 flex-1 space-y-2.5 text-sm">{parts.map(p=><li key={p.label} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{background:p.color}}/><span className="flex-1">{p.label}</span><span className="text-muted tabular-nums">{tot?Math.round(Math.max(0,p.value)/tot*100):0}%</span></li>)}</ul></div>;}

function Compare({label,cur,prev,color}:{label:string;cur:number;prev:number;color:string}){const m=Math.max(1,cur,prev);
  return <div className="space-y-1"><p className="text-sm font-medium">{label}</p>{[["Mês anterior",prev,"#cbd5e1"],["Este mês",cur,color]].map(([l,v,c])=><div key={String(l)} className="flex items-center gap-2 text-xs"><span className="w-20 text-muted">{l}</span><div className="flex-1 h-3 rounded-full bg-brand-soft overflow-hidden"><div className="h-full rounded-full" style={{width:`${Math.max(0,Number(v))/m*100}%`,background:String(c)}}/></div><span className="w-24 text-right tabular-nums">{brl(Number(v))}</span></div>)}</div>;}

export function FinanceDashboard({s,hist}:{s:Summary;hist:{month:string;s:Summary|null}[]}) {
  const [hidden,setHidden]=useState(false);
  const [goal,setGoal]=useState(1000000);
  useEffect(()=>{const g=Number(localStorage.getItem("meta_lucro"));if(g>0)setGoal(g);},[]);// eslint-disable-line react-hooks/set-state-in-effect
  const c=calc(s); const {net,grossProfit,ebitda,operational,beforeTax,profit}=c;
  const p=hist.length>1?hist[hist.length-2].s:null; const pc=p?calc(p):null;
  const money=(n:number)=>hidden?"••••••":brl(n);
  const growth=pc?pct(profit,pc.profit):null;
  const lines:[string,number,boolean][]=[
    ["Receita bruta",s.gross,true],["Deduções",-s.deductions,false],["Receita líquida",net,true],["Custos diretos",-s.direct_cost,false],["Lucro bruto",grossProfit,true],["Despesas operacionais",-s.operating_expense,false],["EBITDA",ebitda,true],["Depreciação",-s.depreciation,false],["Resultado operacional",operational,true],["Receitas financeiras",s.financial_income,false],["Despesas financeiras",-s.financial_expense,false],["Antes dos tributos sobre lucro",beforeTax,true],["Tributos sobre lucro",-s.profit_tax,false],["Lucro líquido",profit,true]
  ];
  const alerts:string[]=[];
  if(s.fee_overdue>0)alerts.push(`Há ${brl(s.fee_overdue)} em mensalidades vencidas.`);
  if(pc&&c.costs>pc.costs*1.1)alerts.push(`Custos e despesas subiram ${fmtPct(pct(c.costs,pc.costs))} em relação ao mês anterior.`);
  if(pc&&s.gross>p!.gross)alerts.push(`O faturamento cresceu ${fmtPct(pct(s.gross,p!.gross))} sobre o mês anterior.`);
  if(goal>0&&profit>=goal*0.8&&profit<goal)alerts.push("Você está perto de bater a meta de lucro do mês.");
  if(profit>=goal&&goal>0)alerts.push("Meta de lucro do mês atingida. Parabéns!");
  return <div className="space-y-5">
    <section className="card-hero">
      <div className="flex justify-between items-center text-sm opacity-90"><span className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Lucro líquido do mês</span><button type="button" onClick={()=>setHidden(v=>!v)} className="min-h-10 rounded-full border border-[#e2c27a]/50 bg-white/10 px-3.5 text-xs text-[#f6ead0]" aria-pressed={hidden}>{hidden?"Mostrar":"Ocultar"}</button></div>
      <p className="font-serif text-[3.4rem] leading-none mt-4 whitespace-nowrap">{money(profit)}</p>
      <div className="gold-rule mt-6 mb-4 opacity-60" aria-hidden/><p className="text-sm"><span className={"mr-1 rounded-full px-2.5 py-1 font-medium "+((growth??0)>=0?"bg-emerald-400/25":"bg-red-400/30")}>{fmtPct(growth)}</span> <span className="opacity-80">vs. mês anterior</span></p>
    </section>
    <div className="grid grid-cols-2 gap-3">{([["Faturamento bruto",s.gross],["Custos e despesas",c.costs],["Pró-labore",s.owner_salary],["Margem líquida",null]] as [string,number|null][]).map(([label,value])=><div className="card px-4" key={label}><p className="text-muted text-sm">{label}</p><p className="font-serif text-[1.4rem] sm:text-3xl leading-tight mt-1.5 whitespace-nowrap">{value==null?(hidden?"•••":net>0?(profit/net*100).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"—"):money(value)}</p></div>)}</div>
    {!hidden&&<>
    <section className="card"><div className="flex items-center justify-between"><h2 className="font-serif text-2xl leading-tight">Minha meta de lucro</h2>
      <label className="text-xs text-muted flex items-center gap-1">Meta R$<input className="input h-11 w-28 px-3 text-sm" inputMode="numeric" defaultValue={goal/100} key={goal} onBlur={e=>{const v=Math.round(Number(e.target.value.replace(/\./g,"").replace(",","."))*100);if(v>0){setGoal(v);localStorage.setItem("meta_lucro",String(v));}}}/></label></div>
      <Gauge value={profit} goal={goal}/>
      <div className="grid grid-cols-2 text-center text-sm"><div><p className="text-muted text-xs">Lucro atual</p><p className="font-semibold text-ok">{brl(profit)}</p></div><div><p className="text-muted text-xs">Falta para a meta</p><p className="font-semibold">{brl(Math.max(0,goal-profit))}</p></div></div></section>
    <section className="card space-y-2"><div className="flex items-center justify-between"><h2 className="font-serif text-2xl leading-tight">Evolução financeira</h2><div className="flex gap-3 text-xs text-muted"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#3567a3]"/>Faturamento</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#c9a352]"/>Lucro</span></div></div><Bars hist={hist}/></section>
    <section className="card space-y-3"><h2 className="font-serif text-2xl leading-tight">Destinação do faturamento</h2>
      <Donut parts={[{label:"Lucro",value:profit,color:"#2f7d55"},{label:"Pró-labore",value:s.owner_salary,color:"#c9a352"},{label:"Impostos e deduções",value:s.deductions+s.profit_tax,color:"#c2703a"},{label:"Custos diretos",value:s.direct_cost,color:"#3567a3"},{label:"Despesas operacionais",value:s.operating_expense+s.depreciation+s.financial_expense,color:"#7d8fa8"}]}/></section>
    {pc&&<section className="card space-y-3"><h2 className="font-serif text-2xl leading-tight">Comparativo mensal</h2>
      <Compare label="Faturamento" cur={s.gross} prev={p!.gross} color="#3567a3"/><Compare label="Custos e despesas" cur={c.costs} prev={pc.costs} color="#c2703a"/><Compare label="Lucro líquido" cur={profit} prev={pc.profit} color="#2f7d55"/></section>}
    {alerts.length>0&&<section className="card space-y-2"><h2 className="font-serif text-2xl leading-tight">Pontos de atenção</h2><ul className="space-y-1.5 text-sm">{alerts.map(a=><li key={a} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-gold" aria-hidden/>{a}</li>)}</ul></section>}
    </>}
    <details className="card sz-details py-3.5"><summary className="font-serif text-xl">DRE completo e caixa</summary><div className="space-y-3 mt-3"><p className="text-muted text-xs">Regime de competência • valores lançados, não necessariamente recebidos.</p>{lines.map(([label,value,strong])=><div className={"flex justify-between gap-3 border-b border-line pb-2 text-sm "+(strong?"font-semibold":"")} key={label}><span>{label}</span><span className="whitespace-nowrap tabular-nums">{money(value)}</span></div>)}
      <p className="text-muted text-xs pt-2">Caixa do mês (somente liquidações efetivas)</p>{[["Entradas",s.cash_in],["Saídas",s.cash_out],["Variação de caixa",s.cash_in-s.cash_out]].map(([label,value])=><div key={String(label)} className="flex justify-between text-sm"><span>{label}</span><strong>{money(Number(value))}</strong></div>)}</div></details>
  </div>;
}

export type Fixed = {id:string;category_code:string;description:string;amount_cents:number;due_day:number;active:boolean};
export function FixedExpenses({fixed,categories,month}:{fixed:Fixed[];categories:Category[];month:string}) {
  const total=fixed.filter(f=>f.active).reduce((a,f)=>a+f.amount_cents,0);
  const label=(c:string)=>categories.find(x=>x.code===c)?.label??c;
  return <div className="space-y-3">
    {fixed.length===0&&<p className="text-muted text-sm">Cadastre aluguel, energia, contador, internet e outras contas que se repetem todo mês.</p>}
    <ul className="divide-y divide-line">{fixed.map(f=><li key={f.id} className={"py-2 flex items-center justify-between gap-2 "+(f.active?"":"opacity-50")}>
      <div><p className="text-sm font-medium">{f.description}</p><p className="text-xs text-muted">{label(f.category_code)} • dia {f.due_day}</p></div>
      <div className="flex items-center gap-2"><span className="text-sm tabular-nums">{brl(f.amount_cents)}</span>
        <ToggleFixed id={f.id} active={f.active}/></div></li>)}</ul>
    {fixed.length>0&&<p className="text-sm flex justify-between font-semibold"><span>Total fixo por mês</span><span>{brl(total)}</span></p>}
    <ActionForm action="fixed_generate" button="Lançar despesas fixas neste mês"><input type="hidden" name="month" value={month+"-01"}/></ActionForm>
    <details className="sz-details"><summary className="text-sm font-medium text-brand">Nova despesa fixa</summary><div className="mt-3"><ActionForm action="fixed_add" button="Salvar despesa fixa">
      <label className="label">Categoria<select className="input mt-1" name="category" required defaultValue=""><option value="" disabled>Selecione</option>{categories.filter(c=>c.cash_direction===-1).map(c=><option key={c.code} value={c.code}>{c.label}</option>)}</select></label>
      <label className="label">Descrição<input className="input mt-1" name="description" required maxLength={200} placeholder="Ex.: aluguel da sala"/></label>
      <label className="label">Valor por mês (R$)<input className="input mt-1" name="amount" inputMode="decimal" placeholder="1500,00" required/></label>
      <label className="label">Dia do vencimento<input className="input mt-1" name="due_day" type="number" min={1} max={31} defaultValue={10} required/></label>
    </ActionForm></div></details>
  </div>;
}
function ToggleFixed({id,active}:{id:string;active:boolean}){const [,submit,pending]=useActionState(financeAction,{});
  return <form action={submit}><input type="hidden" name="action" value="fixed_toggle"/><input type="hidden" name="id" value={id}/><input type="hidden" name="active" value={active?"0":"1"}/>
    <button className="btn h-11 px-3 text-xs border border-line" disabled={pending}>{active?"Pausar":"Ativar"}</button></form>;}
