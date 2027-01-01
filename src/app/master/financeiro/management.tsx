import type { SupabaseClient } from "@supabase/supabase-js";
import { MessageCircle } from "lucide-react";
import { brl, addDays, mondayOf, hhmm } from "@/lib/format";
import { waLink, firstName, absenceText } from "@/lib/wa";
import { FixedExpenses, type Category, type Fixed, type Summary } from "./finance-view";

function calc(s: Summary) {
  const profit = s.gross - s.deductions - s.direct_cost - s.operating_expense - s.depreciation + s.financial_income - s.financial_expense - s.profit_tax;
  return { profit, costs: s.deductions + s.direct_cost + s.operating_expense + s.depreciation + s.financial_expense + s.profit_tax };
}

type Client = { id: string; full_name: string | null; email: string; phone: string | null; status: string; monthly_fee_cents: number | null; weekly_sessions: number | null; session_price_cents: number | null };
type Bk = { client_id: string; class_date: string; start_time: string; status: string };
type Slot = { weekday: number; start_time: string; capacity: number };
type Due = { id: string; client_id: string | null; amount_cents: number; due_on: string; competence: string; finance_settlements: { amount_cents: number }[] | null };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS = ["", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const wd = (d: string) => new Date(d + "T12:00:00Z").getUTCDay();
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const monthFee = (c: Client) => c.monthly_fee_cents || (c.weekly_sessions && c.session_price_cents ? Math.round(c.weekly_sessions * c.session_price_cents * 52 / 12) : 0);
const classValue = (c?: Client) => !c ? 0 : c.session_price_cents || (c.monthly_fee_cents && c.weekly_sessions ? Math.round(c.monthly_fee_cents * 12 / 52 / c.weekly_sessions) : 0);
const active = (b: Bk) => !b.status.startsWith("cancelado");
const nameOf = (c?: Client) => c?.full_name || c?.email || "Aluno";

function Wa({ href, label = "WhatsApp" }: { href: string; label?: string }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#e3f4ea] px-4 text-sm font-medium text-[#1c6b41] transition active:scale-95"><MessageCircle size={16} aria-hidden /> {label}</a>;
}
function Bar({ value, max, color = "#3567a3" }: { value: number; max: number; color?: string }) {
  return <div className="flex-1 h-2.5 rounded-full bg-brand-soft overflow-hidden"><div className="h-full rounded-full" style={{ width: `${max > 0 ? Math.min(100, Math.max(0, value) / max * 100) : 0}%`, background: color }} /></div>;
}

export async function Management({ sb, today, month, s, categories }: { sb: SupabaseClient; today: string; month: string; s: Summary; categories: Category[] }) {
  const mon = mondayOf(today);
  const [cl, due, bk, sl, fx] = await Promise.all([
    sb.from("clients").select("id,full_name,email,phone,status,monthly_fee_cents,weekly_sessions,session_price_cents"),
    sb.from("finance_entries").select("id,client_id,amount_cents,due_on,competence,finance_settlements(amount_cents)").eq("category_code", "monthly_fee").lt("due_on", today).gte("competence", addDays(today, -400)).order("due_on"),
    sb.from("bookings").select("client_id,class_date,start_time,status").gte("class_date", addDays(today, -60)).lt("class_date", addDays(mon, 28)).limit(10000),
    sb.from("time_slots").select("weekday,start_time,capacity").eq("active", true).eq("closed", false),
    sb.from("finance_fixed_expenses").select("id,category_code,description,amount_cents,due_day,active").order("description"),
  ]);
  const clients = (cl.data ?? []) as Client[];
  const byId = new Map(clients.map((c) => [c.id, c]));
  const books = ((bk.data ?? []) as Bk[]).map((b) => ({ ...b, start_time: hhmm(b.start_time) }));
  const slots = ((sl.data ?? []) as Slot[]).filter((x) => x.weekday >= 1 && x.weekday <= 6).map((x) => ({ ...x, start_time: hhmm(x.start_time) }));
  const fixed = (fx.data ?? []) as Fixed[];
  const fixedTotal = fixed.filter((f) => f.active).reduce((a, f) => a + f.amount_cents, 0);
  const actives = clients.filter((c) => c.status === "ativo");
  const paying = actives.filter((c) => monthFee(c) > 0);
  const recurring = paying.reduce((a, c) => a + monthFee(c), 0);
  const ticket = paying.length ? Math.round(recurring / paying.length) : 0;

  // 1. Inadimplência
  const overdue = ((due.data ?? []) as Due[]).map((e) => ({ ...e, open: e.amount_cents - (e.finance_settlements ?? []).reduce((a, x) => a + x.amount_cents, 0) })).filter((e) => e.open > 0);
  const overdueTotal = overdue.reduce((a, e) => a + e.open, 0);

  // 2. Ocupação (próximas 4 semanas)
  const end = addDays(mon, 28);
  const future = books.filter((b) => active(b) && b.class_date >= mon && b.class_date < end);
  const occ = slots.map((x) => { const n = future.filter((b) => wd(b.class_date) === x.weekday && b.start_time === x.start_time).length; return { ...x, booked: n, rate: n / (x.capacity * 4) }; });
  const totalCap = occ.reduce((a, o) => a + o.capacity * 4, 0), totalBooked = occ.reduce((a, o) => a + o.booked, 0);
  const times = [...new Set(occ.map((o) => o.start_time))].sort();
  const wds = [...new Set(occ.map((o) => o.weekday))].sort();
  const emptiest = [...occ].sort((a, b) => a.rate - b.rate || a.start_time.localeCompare(b.start_time)).slice(0, 5);

  // 3. Previsto x recebido + projeção
  const [y, m] = month.split("-").map(Number);
  const nextMonths = [1, 2, 3].map((k) => { const d = new Date(Date.UTC(y, m - 1 + k, 1)); return MESES[d.getUTCMonth()]; });
  const c = calc(s);
  const variable = Math.max(0, c.costs - fixedTotal);

  // 5. Retenção
  const past30 = addDays(today, -30), past7 = addDays(today, -7);
  const risk = actives.map((cl) => {
    const mine = books.filter((b) => b.client_id === cl.id);
    const last = mine.filter((b) => b.status === "presente" && b.class_date <= today).map((b) => b.class_date).sort().pop();
    const faltas = mine.filter((b) => b.status === "falta" && b.class_date >= past30).length;
    const next = mine.some((b) => b.class_date >= today && (b.status === "agendado" || b.status === "confirmado"));
    const why: string[] = [];
    if (faltas >= 2) why.push(`${faltas} faltas em 30 dias`);
    if (!next) why.push("sem aula marcada");
    if (last && days(last, today) > 21) why.push(`última aula há ${days(last, today)} dias`);
    if (!last && mine.length === 0) why.push("sem aulas nos últimos 60 dias");
    return { cl, why };
  }).filter((r) => r.why.length > 0);
  const absences = books.filter((b) => b.status === "falta" && b.class_date >= past7 && b.class_date <= today).sort((a, b) => b.class_date.localeCompare(a.class_date));
  const stopped = clients.filter((x) => ["pausado", "inativo", "cancelado"].includes(x.status)).length;

  // 6. Receita por horário e por plano (últimos 30 dias)
  const perTime = new Map<string, { v: number; n: number }>();
  for (const b of books) if (b.class_date >= past30 && b.class_date < today && active(b)) {
    const r = perTime.get(b.start_time) ?? { v: 0, n: 0 }; r.v += classValue(byId.get(b.client_id)); r.n++; perTime.set(b.start_time, r);
  }
  const timeRows = [...perTime.entries()].sort((a, b) => b[1].v - a[1].v);
  const maxTime = Math.max(1, ...timeRows.map(([, r]) => r.v));
  const classes30 = timeRows.reduce((a, [, r]) => a + r.n, 0), value30 = timeRows.reduce((a, [, r]) => a + r.v, 0);
  const plans = new Map<number, { n: number; v: number }>();
  for (const x of paying) { const k = x.weekly_sessions ?? 0; const r = plans.get(k) ?? { n: 0, v: 0 }; r.n++; r.v += monthFee(x); plans.set(k, r); }

  return <div className="space-y-5">
    <section className="card space-y-4">
      <div className="flex items-baseline justify-between"><h2 className="font-serif text-2xl leading-tight">Mensalidades em atraso</h2><span className={"font-serif text-2xl whitespace-nowrap " + (overdueTotal ? "text-danger" : "text-ok")}>{brl(overdueTotal)}</span></div>
      {overdue.length === 0 ? <p className="text-sm text-muted">Ninguém em atraso.</p> :
        <ul className="divide-y divide-line">{overdue.map((e) => {
          const cli = e.client_id ? byId.get(e.client_id) : undefined;
          const mes = MESES[Number(e.competence.slice(5, 7)) - 1];
          const msg = `Oi${firstName(cli?.full_name) ? ", " + firstName(cli?.full_name) : ""}! Tudo bem? Passando para lembrar que a mensalidade de ${mes} (${brl(e.open)}), com vencimento em ${ddmm(e.due_on)}, ainda está em aberto. Se já pagou, pode desconsiderar. Qualquer dúvida, estou à disposição! 💙 Sara Zorzi Pilates`;
          return <li key={e.id} className="py-2 flex items-center justify-between gap-2">
            <div><p className="text-sm font-medium">{nameOf(cli)}</p><p className="text-xs text-muted">{mes} • venceu {ddmm(e.due_on)} • {days(e.due_on, today)} dias • {brl(e.open)}</p></div>
            <Wa href={waLink(cli?.phone, msg)} label="Cobrar" /></li>;
        })}</ul>}
    </section>

    <section className="card space-y-4">
      <div className="flex items-baseline justify-between"><h2 className="font-serif text-2xl leading-tight">Ocupação da agenda</h2><span className="font-semibold">{totalCap ? Math.round(totalBooked / totalCap * 100) : 0}%</span></div>
      <p className="text-xs text-muted">Próximas 4 semanas • {totalBooked} de {totalCap} vagas preenchidas</p>
      {times.length > 0 && <div className="overflow-x-auto"><table className="w-full text-sm border-separate border-spacing-0.5">
        <thead><tr><th />{wds.map((w) => <th key={w} className="font-medium text-muted">{DIAS[w]}</th>)}</tr></thead>
        <tbody>{times.map((t) => <tr key={t}><td className="text-muted pr-1 tabular-nums">{t}</td>{wds.map((w) => {
          const o = occ.find((x) => x.weekday === w && x.start_time === t);
          return <td key={w} className="text-center rounded-lg h-9 tabular-nums" style={{ background: o ? `rgba(53,103,163,${0.06 + Math.min(1, o.rate) * 0.94})` : "transparent", color: o && o.rate >= 0.78 ? "#fff" : undefined }}>{o ? Math.round(o.rate * 100) + "%" : ""}</td>;
        })}</tr>)}</tbody></table></div>}
      {emptiest.length > 0 && <p className="text-sm"><span className="text-muted">Horários com mais vagas (bons para promoção): </span>{emptiest.map((o) => `${DIAS[o.weekday]} ${o.start_time}`).join(", ")}</p>}
    </section>

    <section className="card space-y-4">
      <h2 className="font-serif text-2xl leading-tight">Previsto x recebido</h2>
      <div className="space-y-1"><div className="text-sm"><span className="block text-muted">Mensalidades recebidas</span><span className="tabular-nums">{brl(s.fee_received)} de {brl(s.fee_expected)}</span></div><Bar value={s.fee_received} max={s.fee_expected} color="#2f7d55" /></div>
      <div className="space-y-1"><div className="text-sm"><span className="block text-muted">Faturamento recebido</span><span className="tabular-nums">{brl(s.cash_in)} de {brl(s.gross)}</span></div><Bar value={s.cash_in} max={s.gross} /></div>
      <p className="text-xs text-muted pt-1">Projeção dos próximos 3 meses (mensalidades dos alunos ativos menos despesas fixas e a média de despesas variáveis deste mês)</p>
      <div className="grid gap-2 sm:grid-cols-3">{nextMonths.map((n) => <div key={n} className="grid grid-cols-[1fr_auto] items-center rounded-2xl bg-brand-soft px-4 py-3 sm:block"><p className="text-sm text-muted capitalize">{n}</p><p className="text-right font-serif text-xl leading-tight sm:text-left">{brl(recurring)}</p><p className={"col-span-2 text-right text-xs sm:text-left " + (recurring - fixedTotal - variable >= 0 ? "text-ok" : "text-danger")}>resultado {brl(recurring - fixedTotal - variable)}</p></div>)}</div>
    </section>

    <section className="card space-y-4">
      <h2 className="font-serif text-2xl leading-tight">Despesas fixas e lucro real</h2>
      {fx.error ? <p className="text-sm text-danger">Para usar esta parte, rode o arquivo <b>0011_fixed_expenses.sql</b> no Supabase (SQL Editor).</p> : <FixedExpenses fixed={fixed} categories={categories} month={month} />}
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-brand-soft p-3"><p className="text-xs text-muted">Lucro real do mês</p><p className={"font-semibold " + (c.profit >= 0 ? "text-ok" : "text-danger")}>{brl(c.profit)}</p></div>
        <div className="rounded-2xl bg-brand-soft p-3"><p className="text-xs text-muted">Alunos para pagar o fixo</p><p className="font-semibold">{ticket ? Math.ceil(fixedTotal / ticket) : "—"}</p></div>
      </div>
      <p className="text-xs text-muted">Lucro real = faturamento menos impostos (MEI ou Simples, lance em &quot;Tributos sobre faturamento&quot;), custos, despesas e equipamentos.</p>
    </section>

    <section className="card space-y-4">
      <div className="flex items-baseline justify-between"><h2 className="font-serif text-2xl leading-tight">Retenção de alunos</h2><span className="whitespace-nowrap text-xs text-muted">{stopped} {stopped === 1 ? "inativo" : "inativos"}</span></div>
      {absences.length > 0 && <div className="space-y-1"><p className="text-sm font-medium">Faltas dos últimos 7 dias</p>
        <ul className="divide-y divide-line">{absences.map((b, i) => { const cli = byId.get(b.client_id); return <li key={i} className="py-2 flex items-center justify-between gap-2"><div><p className="text-sm">{nameOf(cli)}</p><p className="text-xs text-muted">{ddmm(b.class_date)} às {b.start_time}</p></div><Wa href={waLink(cli?.phone, absenceText(cli?.full_name, b.class_date, today))} label="Remarcar" /></li>; })}</ul></div>}
      <p className="text-sm font-medium">Alunos em risco</p>
      {risk.length === 0 ? <p className="text-sm text-muted">Todos os alunos ativos estão frequentando.</p> :
        <ul className="divide-y divide-line">{risk.map(({ cl, why }) => <li key={cl.id} className="py-2 flex items-center justify-between gap-2"><div><p className="text-sm">{nameOf(cl)}</p><p className="text-xs text-warn">{why.join(" • ")}</p></div>
          <Wa href={waLink(cl.phone, `Oi${firstName(cl.full_name) ? ", " + firstName(cl.full_name) : ""}! Tudo bem com você? Senti sua falta nas aulas. Posso ajudar com alguma coisa? Vamos marcar sua próxima sessão? 💙 Sara Zorzi Pilates`)} label="Chamar" /></li>)}</ul>}
    </section>

    <section className="card space-y-4">
      <h2 className="font-serif text-2xl leading-tight">Ticket médio e receita por horário</h2>
      <div className="grid grid-cols-3 gap-2 text-center [&>div]:px-1">
        <div className="rounded-2xl bg-brand-soft p-3"><p className="text-xs text-muted">Ticket médio</p><p className="text-[.8rem] font-semibold whitespace-nowrap">{brl(ticket)}</p></div>
        <div className="rounded-2xl bg-brand-soft p-3"><p className="text-xs text-muted">Por aula</p><p className="text-[.8rem] font-semibold whitespace-nowrap">{brl(classes30 ? Math.round(value30 / classes30) : 0)}</p></div>
        <div className="rounded-2xl bg-brand-soft p-3"><p className="text-xs text-muted">Pagantes</p><p className="text-sm font-semibold">{paying.length}</p></div>
      </div>
      {plans.size > 0 && <div className="space-y-1"><p className="text-sm font-medium">Por plano</p>{[...plans.entries()].sort((a, b) => a[0] - b[0]).map(([k, r]) => <div key={k} className="flex justify-between text-sm"><span>{k ? `${k}x por semana` : "Sem frequência"} • {r.n} aluno{r.n > 1 ? "s" : ""}</span><span className="tabular-nums">{brl(r.v)}/mês</span></div>)}</div>}
      <p className="text-sm font-medium">Receita por horário (últimos 30 dias)</p>
      {timeRows.length === 0 ? <p className="text-sm text-muted">Sem aulas no período.</p> :
        <div className="space-y-1.5">{timeRows.map(([t, r]) => <div key={t} className="flex items-center gap-2 text-sm"><span className="w-12 tabular-nums">{t}</span><Bar value={r.v} max={maxTime} color="#c9a352" /><span className="w-24 text-right tabular-nums">{brl(r.v)}</span></div>)}</div>}
    </section>
  </div>;
}
