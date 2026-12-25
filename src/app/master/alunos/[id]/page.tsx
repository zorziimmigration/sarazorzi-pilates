import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ClipboardList, FileSignature, History, Repeat, Stethoscope, Wallet } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, hhmm, listDate, phoneBR, shortDate, monthYear, brl, addDays, mondayOf, firstName } from "@/lib/format";
import { bookingStatus, CLIENT_STATUS, creditOrigin, creditStatus, CREDIT_SELECT, dateTimeBR, PAY_METHOD, PAY_STATUS, scheduleLabel, STATUS_BG, type Booking, type Credit } from "@/lib/studio";
import { SIGNED_SELECT, cpfMask, type Signed } from "@/lib/contract";
import { intakeState, type IntakeRow } from "@/lib/intake";
import { IntakeRequest } from "@/components/intake-request";
import { RiskAlert } from "@/components/risk-alert";
import { risksByClient } from "@/lib/risk";
import { ActionForm, Submit } from "@/components/action-form";
import { ContractPdfButton } from "@/components/contract-pdf-button";
import { EmptyState, LinkRow, Pill, SectionTitle } from "@/components/ui";
import { ClientForm, type Client } from "../client-form";
import { grantMakeup } from "../actions";
import { PhotoEditor } from "@/components/photo-editor";
import type { Exercise, Felt } from "@/lib/exercises";
import { HomePlan, type PlanItem } from "./home-plan";
import { ScheduleEditor } from "./schedule-editor";
import { ClientActions, ContractFile, InviteButton, RenewButton, RevokeButton } from "./client-tools";

const TABS = [["resumo", "Resumo"], ["horarios", "Horários"], ["aulas", "Aulas"], ["exercicios", "Exercícios"], ["pagamentos", "Pagamentos"], ["contrato", "Contrato"], ["dados", "Cadastro"]] as const;
type Ev = { id: number; action: string; actor_role: string; class_date: string; start_time: string; from_date: string | null; from_time: string | null; from_status: string | null; to_status: string | null; created_at: string };
const ACTOR: Record<string, string> = { master: "Master", admin: "Sara", student: "Aluno", sistema: "Automático" };
const evText = (e: Ev) => {
  const at = `${shortDate(e.class_date).slice(0, 5)} às ${hhmm(e.start_time)}`;
  switch (e.action) {
    case "remarcada": return `Remarcou de ${shortDate(e.from_date!).slice(0, 5)} às ${hhmm(e.from_time!)} para ${at}`;
    case "cancelada": return `Desmarcou a aula de ${at}${e.to_status === "cancelado_tarde" ? ", fora do prazo" : ""}`;
    case "reativada": return `Desfez o cancelamento de ${at}`;
    case "presenca": return `${e.to_status === "presente" ? "Marcou presença" : e.to_status === "falta" ? "Marcou falta" : "Desfez a marcação"} em ${at}`;
    case "reposicao": return `Agendou reposição para ${at}`;
    case "fixa": return `Horário fixo gerado para ${at}`;
    case "fechamento": return `Sem aula em ${at}, estúdio fechado`;
    case "removida": return `Aula de ${at} retirada da agenda`;
    default: return `Agendou aula para ${at}`;
  }
};

export default async function Aluno({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string; novo?: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const sp = await searchParams;
  const tab = TABS.find(([k]) => k === sp.aba)?.[0] ?? "resumo";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const today = todayISO();
  const [{ data: client }, { data: sched }, { data: bk }, { data: cr }] = await Promise.all([
    sb.from("clients").select("*").eq("id", id).maybeSingle(),
    sb.from("client_schedules").select("id, weekday, start_time").eq("client_id", id).order("weekday").order("start_time"),
    sb.from("bookings").select("id, class_date, start_time, status, is_makeup, cancel_kind, schedule_id, original_date, original_time, canceled_at").eq("client_id", id).gte("class_date", addDays(today, -400)).order("class_date", { ascending: false }).order("start_time", { ascending: false }).limit(500),
    sb.from("makeup_credits").select(CREDIT_SELECT).eq("client_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (!client) notFound();
  const c = client as Client, books = (bk ?? []) as Booking[], credits = (cr ?? []) as unknown as Credit[], schedule = sched ?? [];
  const upcoming = books.filter((b) => b.class_date >= today && ["agendado", "confirmado"].includes(b.status)).reverse();
  const count = (f: (b: Booking) => boolean) => books.filter(f).length;
  const available = credits.filter((x) => creditStatus(x, today).key === "disponivel").length;

  let body: React.ReactNode;
  if (tab === "dados") {
    const { data: plans } = await sb.from("studio_plans").select("weekly_sessions, price_cents").order("weekly_sessions");
    body = <ClientForm key={JSON.stringify(c)} c={c} plans={plans ?? []} today={today} />;
  } else if (tab === "horarios") {
    const [{ data: slots }, { data: fixed }] = await Promise.all([
      sb.from("time_slots").select("weekday, start_time, capacity, kind, closed").eq("active", true).lte("weekday", 5).order("start_time"),
      sb.from("client_schedules").select("client_id, weekday, start_time"),
    ]);
    body = <ScheduleEditor key={schedule.map((s) => s.id).join()} clientId={id} plan={c.weekly_sessions} today={today} joined={c.joined_on} initial={schedule.map((s) => `${s.weekday} ${hhmm(s.start_time)}`)}
      slots={(slots ?? []).filter((s) => !s.closed || schedule.some((x) => x.weekday === s.weekday && x.start_time === s.start_time)).map((s) => ({ weekday: s.weekday, time: hhmm(s.start_time), free: (s.kind === "individual" ? 1 : s.capacity) - (fixed ?? []).filter((f) => f.client_id !== id && f.weekday === s.weekday && f.start_time === s.start_time).length }))} />;
  } else if (tab === "exercicios") {
    const cols = "id, title, area, instructions, video_path, poster_path, video_s, video_ratio, active";
    const [{ data: library }, { data: plan }] = await Promise.all([
      sb.from("exercises").select(cols).eq("active", true).order("title"),
      sb.from("client_exercises").select(`id, sets, reps, hold_s, per_week, note, exercise:exercises(${cols}), exercise_logs(done_on, felt)`).eq("client_id", id).eq("active", true).order("created_at").order("done_on", { referencedTable: "exercise_logs", ascending: false }).limit(40, { referencedTable: "exercise_logs" }),
    ]);
    const monday = mondayOf(today), month = addDays(today, -29);
    const items = ((plan ?? []) as unknown as (PlanItem & { exercise_logs: { done_on: string; felt: Felt | null }[] })[]).map(({ exercise_logs: logs, ...i }) => ({
      ...i, week: logs.filter((l) => l.done_on >= monday).length, month: logs.filter((l) => l.done_on >= month).length, last: logs[0] ? { on: logs[0].done_on, felt: logs[0].felt } : null }));
    body = <HomePlan clientId={id} first={firstName(c.full_name) || "o aluno"} items={items} library={(library ?? []) as Exercise[]} />;
  } else if (tab === "pagamentos") {
    const { data } = await sb.from("finance_entries").select("id, competence, due_on, amount_cents, finance_settlements(amount_cents, paid_on, method)").eq("client_id", id).eq("category_code", "monthly_fee").order("competence", { ascending: false }).limit(36);
    body = (data ?? []).length === 0 ? <EmptyState icon={<Wallet />} title="Nenhuma mensalidade lançada">As mensalidades do mês são geradas no Financeiro.</EmptyState> : (
      <ul className="card divide-y divide-line p-0">
        {(data ?? []).map((e) => {
          const paid = e.finance_settlements.reduce((n, s) => n + s.amount_cents, 0), last = [...e.finance_settlements].sort((a, b) => b.paid_on.localeCompare(a.paid_on))[0];
          const st = PAY_STATUS[paid >= e.amount_cents ? "pago" : e.due_on < today ? "atrasado" : "pendente"];
          return <li key={e.id} className="flex items-center gap-3 px-5 py-4"><span className="min-w-0 flex-1"><span className="block font-medium capitalize">{monthYear(e.competence)}</span><span className="block text-sm text-muted">{last && paid >= e.amount_cents ? `Pago em ${shortDate(last.paid_on)} · ${PAY_METHOD[last.method]}` : `Vence em ${shortDate(e.due_on)}${paid ? ` · recebido ${brl(paid)}` : ""}`}</span></span><span className="text-right"><span className="mb-1 block font-serif text-xl">{brl(e.amount_cents)}</span><Pill tone={st.tone}>{st.label}</Pill></span></li>;
        })}
      </ul>
    );
  } else if (tab === "contrato") {
    const { data: signs } = await sb.from("term_acceptances").select(SIGNED_SELECT).eq("client_id", id).order("accepted_at", { ascending: false });
    const list = (signs ?? []) as unknown as Signed[];
    const [{ data: terms }, { data: version }] = await Promise.all([sb.from("studio_terms").select("version, title, body, published_at").in("version", list.length ? list.map((s) => s.version) : [0]), sb.rpc("current_term_version")]);
    const current = list.find((s) => s.version === version && (!c.term_renew_at || s.accepted_at > c.term_renew_at));
    body = (
      <div className="space-y-6">
        <section className="card space-y-4">
          <div className="flex items-start justify-between gap-3"><h2 className="font-serif text-2xl">Contrato pelo app</h2>{version == null ? <Pill>Não publicado</Pill> : current ? <Pill tone="ok">Assinado</Pill> : <Pill tone="gold">Aguardando assinatura</Pill>}</div>
          {version == null ? <p className="text-sm text-muted">O contrato ainda não foi publicado. <Link href="/master/termo" className="font-medium text-brand underline">Revisar a minuta</Link></p>
            : !current && <p className="text-sm text-muted">O aluno lê e assina ao abrir o app. Sem assinar, não consegue agendar.</p>}
          {list.length > 0 && (
            <ul className="divide-y divide-line">
              {list.map((s) => { const t = (terms ?? []).find((x) => x.version === s.version); return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 basis-52"><span className="block font-medium">Versão {s.version} · {dateTimeBR(s.accepted_at)}</span><span className="block text-sm text-muted">{s.signer_name}{s.is_guardian && ", responsável legal"} · <span className="whitespace-nowrap">CPF {cpfMask(s.signer_cpf)}</span></span></span>
                  {t && <ContractPdfButton term={t} signed={s} label="PDF assinado" />}
                </li>); })}
            </ul>
          )}
          {current && <RenewButton id={id} />}
        </section>
        <ContractFile id={id} path={c.contract_path ?? null} />
      </div>
    );
  } else if (tab === "aulas") {
    const { data: ev } = await sb.from("booking_events").select("*").eq("client_id", id).neq("action", "fixa").order("id", { ascending: false }).limit(60);
    const past = books.filter((b) => !upcoming.includes(b) && (b.class_date <= today || b.canceled_at) && !(b.status === "cancelado" && b.cancel_kind === "remocao"));
    body = (
      <div className="space-y-7">
        <section>
          <SectionTitle icon={<Repeat />}>Reposições</SectionTitle>
          <div className="card space-y-4">
            {credits.length === 0 && <p className="text-sm text-muted">Nenhuma reposição registrada.</p>}
            {credits.length > 0 && <ul className="divide-y divide-line">{credits.map((x) => { const s = creditStatus(x, today); return (
              <li key={x.id} className="flex items-center gap-3 py-3 first:pt-0"><span className="min-w-0 flex-1"><span className="block font-medium">{creditOrigin(x)}</span><span className="block text-sm text-muted">{x.used ? `${s.key === "pendente" ? "Marcada para" : "Usada em"} ${shortDate(x.used.class_date)} às ${hhmm(x.used.start_time)}` : x.expires_on ? `Usar até ${shortDate(x.expires_on)}` : "Sem prazo para usar"}</span></span><Pill tone={s.tone}>{s.label}</Pill>{!x.used_booking_id && <RevokeButton id={x.id} />}</li>); })}</ul>}
            <ActionForm action={grantMakeup} reset className="space-y-2 border-t border-line pt-4">
              <input type="hidden" name="id" value={id} /><label className="label" htmlFor="note">Conceder reposição</label>
              <div className="flex gap-2"><input id="note" name="note" maxLength={200} className="input" placeholder="Motivo, ex.: viagem" /><Submit className="btn-soft shrink-0" pendingText="…">Conceder</Submit></div>
            </ActionForm>
          </div>
        </section>
        <section>
          <SectionTitle icon={<CalendarDays />}>Histórico de aulas</SectionTitle>
          {past.length === 0 ? <p className="card text-sm text-muted">Nenhuma aula ainda.</p> : (
            <ul className="card divide-y divide-line p-0">{past.slice(0, 60).map((b) => { const s = bookingStatus(b); return <li key={b.id} className="flex items-center gap-3 px-5 py-3"><span className={`h-9 w-1 rounded-full ${STATUS_BG[s.tone]}`} aria-hidden /><span className="flex-1"><span className="block font-medium">{shortDate(b.class_date)}</span><span className="block text-sm text-muted">{hhmm(b.start_time)}{b.original_date && ` · era ${shortDate(b.original_date).slice(0, 5)}`}</span></span><Pill tone={s.tone}>{b.status === "agendado" || b.status === "confirmado" ? "Sem registro" : s.label}</Pill></li>; })}</ul>)}
        </section>
        <section>
          <SectionTitle icon={<History />}>Quem alterou</SectionTitle>
          {(ev ?? []).length === 0 ? <p className="card text-sm text-muted">Nenhuma alteração registrada.</p> : (
            <ol className="card space-y-4">{((ev ?? []) as Ev[]).map((e) => <li key={e.id} className="flex gap-3"><span className="mt-2 size-2 shrink-0 rounded-full bg-gold" aria-hidden /><span><span className="block leading-snug">{evText(e)}</span><span className="block text-sm text-muted">{ACTOR[e.actor_role] ?? e.actor_role} · {dateTimeBR(e.created_at)}</span></span></li>)}</ol>)}
        </section>
      </div>
    );
  } else {
    const [{ data: intakes }, risks, { data: exam }] = await Promise.all([
      sb.from("client_intakes").select("id, client_id, status, created_at, completed_at, signed_at, reminded_at").eq("client_id", id).order("created_at", { ascending: false }),
      risksByClient(sb, [id]),
      sb.from("clinical_anamnesis").select("evaluated_on").eq("client_id", id).maybeSingle(),
    ]);
    const saved = (intakes ?? []).filter((x) => x.status === "completed");
    const it = intakeState((intakes ?? []) as IntakeRow[]);
    body = (
      <div className="space-y-6">
        <RiskAlert risks={risks[id] ?? []} href={`/master/ficha/${id}?aba=aluno`} />
        <section aria-label="Anamnese"><ul className="card divide-y divide-line p-0">
          <LinkRow href={`/master/ficha/${id}?aba=aluno`} icon={<ClipboardList />} title="Anamnese do aluno" sub={it.on ? `Respondida em ${shortDate(it.on)}${it.key === "again" ? ", nova pedida" : it.signed ? " e assinada" : ", sem assinatura"}` : "Respostas e mapa corporal"} right={it.key === "ok" ? undefined : <Pill tone="gold">Falta</Pill>} />
          <LinkRow href={`/master/ficha/${id}`} icon={<Stethoscope />} title="Avaliação da Sara" sub={exam ? `Feita em ${shortDate(exam.evaluated_on)}` : "Ficha clínica e evolução"} right={exam ? undefined : <Pill tone="gold">Falta</Pill>} />
        </ul>
          <div className="mt-3"><IntakeRequest clientId={id} name={c.full_name || c.email} phone={c.phone} entered={!!c.user_id} state={it} /></div>
        </section>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat n={count((b) => b.status === "presente" || b.status === "reposicao")} l="Presenças" dot="bg-st-presenca" /><Stat n={count((b) => b.status === "falta")} l="Faltas sem aviso" dot="bg-st-falta" />
          <Stat n={count((b) => b.cancel_kind === "aviso" || b.status === "cancelado_tarde")} l="Faltas avisadas" dot="bg-st-avisada" /><Stat n={available} l="Reposições a usar" dot="bg-st-reposicao" />
        </dl>
        {c.health_restrictions && <section className="card border-gold/45 bg-gold-soft"><h2 className="font-serif text-xl">Restrições de saúde</h2><p className="mt-1 whitespace-pre-line">{c.health_restrictions}</p></section>}
        {saved.length > 0 && (
          <section>
            <SectionTitle icon={<History />}>Histórico de anamneses</SectionTitle>
            <ul className="card divide-y divide-line p-0">{saved.map((x, n) => (
              <LinkRow key={x.id} href={`/master/ficha/${id}?aba=aluno&anamnese=${x.id}`} title={dateTimeBR(x.completed_at ?? x.created_at)} sub={n === 0 ? "Mais recente" : undefined} right={x.signed_at ? <Pill tone="ok">Assinada</Pill> : <Pill>Sem assinatura</Pill>} />))}</ul>
          </section>
        )}
        <section>
          <SectionTitle icon={<CalendarDays />}>Próximas aulas</SectionTitle>
          {upcoming.length === 0 ? <p className="card text-sm text-muted">Nenhuma aula marcada.</p> : (
            <ul className="card divide-y divide-line p-0">{upcoming.slice(0, 5).map((b) => <li key={b.id}><Link href={`/master/agenda?d=${b.class_date}`} className="flex min-h-14 items-center gap-4 px-5 py-3"><span className="w-16 font-serif text-2xl">{hhmm(b.start_time)}</span><span className="flex-1">{listDate(b.class_date)}</span>{b.is_makeup && <Pill tone="reposicao">Reposição</Pill>}</Link></li>)}</ul>)}
        </section>
        <section className="card">
          <h2 className="mb-4 font-serif text-2xl">Dados</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Info t="Horários fixos" v={schedule.map((s) => scheduleLabel(s)).join(", ") || "Não definidos"} /><Info t="Mensalidade" v={c.monthly_fee_cents != null ? `${brl(c.monthly_fee_cents)}, vence dia ${c.due_day ?? 10}` : "Não definida"} />
            <Info t="Contato" v={[phoneBR(c.phone), c.email].filter(Boolean).join(" · ")} /><Info t="Endereço" v={c.address} /><Info t="Emergência" v={[c.emergency_name, phoneBR(c.emergency_phone)].filter(Boolean).join(" · ")} />
            <Info t="Nascimento" v={c.birth_date ? shortDate(c.birth_date) : null} /><Info t="No estúdio desde" v={shortDate(c.joined_on)} />{c.ended_on && <Info t="Contrato encerrado em" v={shortDate(c.ended_on)} />}{c.admin_notes && <Info t="Observações" v={c.admin_notes} />}
          </dl>
        </section>
        <ul className="card divide-y divide-line p-0">
          <LinkRow href={`/master/alunos/${id}?aba=contrato`} icon={<FileSignature />} title="Contrato" sub="Assinatura e arquivos" />
        </ul>
        <ClientActions id={id} name={c.full_name || c.email} status={c.status} access={c.access_enabled} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        <PhotoEditor id={id} name={c.full_name || c.email} path={c.photo_path ?? null} />
        <div className="min-w-0 flex-1"><h1 className="font-serif text-3xl leading-tight">{c.full_name || c.email}</h1>
          <p className="mt-1.5 flex flex-wrap gap-1.5"><Pill tone={c.status === "ativo" ? "ok" : "gold"}>{CLIENT_STATUS.find(([k]) => k === c.status)?.[1] ?? c.status}</Pill>{c.weekly_sessions && <Pill tone="brand">{c.weekly_sessions}x por semana</Pill>}{!c.user_id && c.access_enabled && <Pill>Ainda não entrou no app</Pill>}{!c.access_enabled && <Pill tone="danger">Sem acesso ao app</Pill>}</p></div>
      </header>
      {(sp.novo || !c.user_id) && c.access_enabled && <InviteButton name={c.full_name} email={c.email} phone={c.phone} />}
      <nav aria-label="Áreas do aluno" className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0"><div className="seg min-w-max" role="tablist">{TABS.map(([k, l]) => <Link key={k} role="tab" aria-selected={tab === k} href={`/master/alunos/${id}?aba=${k}`} scroll={false} className="seg-item whitespace-nowrap">{l}</Link>)}</div></nav>
      {body}
    </div>
  );
}
function Stat({ n, l, dot }: { n: number; l: string; dot: string }) {
  return <div className="card flex flex-col-reverse justify-end"><dt className="mt-1 text-sm leading-tight text-muted"><span className={`mr-1.5 inline-block size-2 rounded-full ${dot}`} aria-hidden />{l}</dt><dd className="font-serif text-4xl leading-none">{n}</dd></div>;
}
function Info({ t, v }: { t: string; v?: string | null }) {
  return <div className="min-w-0"><dt className="text-xs text-muted">{t}</dt><dd className="break-words">{v || "Não informado"}</dd></div>;
}
