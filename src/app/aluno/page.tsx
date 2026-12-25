import { StudioVideo } from "@/components/studio-video";
import Image from "next/image";
import Link from "next/link";
import { Bell, CalendarClock, CalendarDays, CalendarPlus, Check, ChevronRight, Dumbbell, HeartHandshake, History, Sparkles, Wallet } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { CHECKIN_FIELDS, type Checkin } from "@/lib/checkin";
import { CheckinForm } from "./checkin-card";
import { weekProgress, type HomeExercise } from "@/lib/exercises";
import { ReviewInvite } from "@/components/review-invite";
import { InstallHint } from "@/components/install-hint";
import { EmptyState, LinkRow, PageHeader, Pill, Ring, SectionTitle } from "@/components/ui";
import type { Growth } from "@/lib/studio";
import { longDate, hhmm, endTime, todayISO, nowHHMM, firstName, greeting, mondayOf, addDays, weekdayShort, dayNum, brl, shortDate } from "@/lib/format";

const NOTICE: Record<string, string> = {
  confirmed: "Aula agendada", reminder_24h: "Lembrete: sua aula se aproxima",
  reminder_2h: "Sua aula é daqui a 2 horas", reminder_1h: "Sua aula começa em breve", rescheduled: "Horário atualizado", canceled: "Aula cancelada",
};
const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const whenLabel = (n: number) => (n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Em ${n} dias`);

export default async function AlunoHome() {
  const { sb, user } = await requireRole("student");
  const { data: me } = await sb.from("student_profile").select("id, full_name").eq("user_id", user.id).single();
  const today = todayISO();
  const now = nowHHMM();
  const monday = mondayOf(today);
  const monthStart = today.slice(0, 8) + "01";
  const [{ data: upcoming }, { data: period }, { data: s }, { data: noticeData, error: noticeError }, { data: homeData }, { data: pays }, { data: reports }, { data: growthData }] = await Promise.all([
    sb.from("bookings").select("id, class_date, start_time, status")
      .eq("client_id", me!.id).in("status", ["agendado", "confirmado"]).gte("class_date", today)
      .order("class_date").order("start_time").limit(5),
    // Mês atual e semana atual (a semana pode começar no mês anterior ou terminar no seguinte).
    sb.from("bookings").select("class_date, status")
      .eq("client_id", me!.id).in("status", ["agendado", "confirmado", "presente", "reposicao"])
      .gte("class_date", monday < monthStart ? monday : monthStart).lte("class_date", addDays(monthStart, 37)),
    sb.from("student_settings").select("class_minutes").single(),
    sb.rpc("my_booking_notices"),
    sb.rpc("my_home_exercises"),
    sb.rpc("my_payments"),
    sb.rpc("my_payment_reports"),
    sb.rpc("my_growth"),
  ]);
  const growth = growthData as Growth | null;
  const minutes = s?.class_minutes ?? 50;
  const coming = (upcoming ?? []).filter((b) => b.class_date > today || hhmm(b.start_time) > now);
  const next = coming[0];
  // "Como você está hoje?" aparece só no dia da aula, até ela começar.
  const { data: checkin, error: checkinError } = next?.class_date === today
    ? await sb.from("class_checkins").select(CHECKIN_FIELDS).eq("booking_id", next.id).eq("class_date", today).maybeSingle() : { data: null, error: null };
  const inMonth = (period ?? []).filter((b) => b.class_date.startsWith(today.slice(0, 7)));
  const isDone = (st: string) => st === "presente" || st === "reposicao";
  const done = inMonth.filter((b) => isDone(b.status)).length;
  const planned = done + inMonth.filter((b) => !isDone(b.status) && b.class_date >= today).length;
  const notices = (noticeData ?? []) as { id: string; kind: string; class_date: string; start_time: string }[];
  // Mensalidade em aberto: só chama atenção perto do vencimento ou depois dele.
  const waiting = new Set(((reports ?? []) as { competence: string; status: string }[]).filter((r) => r.status === "aguardando").map((r) => r.competence));
  const bill = ((pays ?? []) as { competence: string; due_on: string; amount_cents: number; paid_cents: number; status: string }[])
    .filter((p) => p.status !== "pago" && !waiting.has(p.competence) && p.due_on <= addDays(today, 10)).sort((a, b) => a.due_on.localeCompare(b.due_on))[0];
  const home = (homeData ?? []) as HomeExercise[], homeWeek = weekProgress(home);
  const name = firstName(me?.full_name);
  const week = Array.from({ length: 5 }, (_, i) => addDays(monday, i));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={longDate(today)} title={`${greeting()}${name ? `, ${name}` : ""}`} sub={<span className="font-serif text-xl italic">Seu momento de cuidar de você.</span>} />

      <section className="card-hero p-0" aria-label="Sua próxima aula">
        <div className="relative h-56 overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)]" aria-hidden>
          <StudioVideo />
        </div>
        <div className="relative px-6 pb-6 pt-1">
          {next ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Sua próxima aula</p>
                <span className="rounded-full bg-gradient-to-r from-[#d3ab58] to-[#f3e0ad] px-3 py-1 text-xs font-semibold text-[#2a2008]">{whenLabel(daysUntil(today, next.class_date))}</span>
              </div>
              <p className="mt-4 font-serif text-6xl leading-none">{hhmm(next.start_time)}</p>
              <p className="mt-2 text-lg">{longDate(next.class_date)}</p>
              <div className="gold-rule my-4 opacity-60" aria-hidden />
              <p className="flex items-center justify-between gap-2 text-sm text-white/85">
                <span className="flex items-center gap-2"><Check size={16} className="text-[#f0dca9]" aria-hidden /> Vaga confirmada</span>
                <span>até {endTime(next.start_time, minutes)} · {minutes} min</span>
              </p>
            </>
          ) : (
            <>
              <p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Sua próxima aula</p>
              <p className="mt-4 font-serif text-3xl leading-tight">Que tal reservar seu próximo momento?</p>
              <p className="mt-2 text-sm text-white/80">Você ainda não tem aulas agendadas.</p>
              <Link href="/aluno/agendar" className="btn-gold mt-5 w-full"><CalendarPlus size={19} aria-hidden /> Agendar minha aula</Link>
            </>
          )}
        </div>
      </section>

      {next?.class_date === today && !checkinError && <CheckinForm key={next.id} booking={next.id} time={hhmm(next.start_time)} saved={checkin as Checkin | null} />}

      {next && <Link href="/aluno/agendar" className="btn-primary h-14 w-full text-base"><CalendarPlus size={20} aria-hidden /> Agendar outra aula</Link>}

      {bill && (
        <Link href="/aluno/pagamentos" className="card card-link flex items-center gap-4 ring-1 ring-gold/50">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-accent" aria-hidden><Wallet size={21} /></span>
          <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">Faça seu pagamento</span><span className="block text-sm text-muted">{brl(bill.amount_cents - bill.paid_cents)}, {bill.status === "atrasado" ? "venceu" : "vence"} em {shortDate(bill.due_on).slice(0, 5)}</span></span>
          <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
        </Link>
      )}
      {growth?.ask_review && growth.review_url && <ReviewInvite url={growth.review_url} milestone={growth.milestone} />}

      <section className="card" aria-label="Sua semana">
        <div className="flex items-center gap-5">
          <Ring value={planned ? done / planned : 0} size={92} stroke={7}><span className="font-serif text-3xl leading-none">{done}</span></Ring>
          <div className="min-w-0">
            <h2 className="font-serif text-2xl leading-tight">{done === 0 ? "Seu mês começa aqui" : `${done} ${done === 1 ? "aula feita" : "aulas feitas"} este mês`}</h2>
            <p className="mt-1 text-sm text-muted">{planned > done ? `Mais ${planned - done} ${planned - done === 1 ? "agendada" : "agendadas"} até o fim do mês.` : done > 0 ? "Continue no seu ritmo." : "Reserve sua primeira aula do mês."}</p>
          </div>
        </div>
        <ol className="mt-5 grid grid-cols-5 gap-2 border-t border-line pt-4">
          {week.map((d) => {
            const mine = (period ?? []).filter((b) => b.class_date === d && (isDone(b.status) || d >= today));
            const wasDone = mine.some((b) => isDone(b.status));
            return (
              <li key={d} className="flex flex-col items-center gap-1.5 text-center" aria-current={d === today ? "date" : undefined}>
                <span className="text-xs capitalize text-muted">{weekdayShort(d)}</span>
                <span className={`grid size-11 place-items-center rounded-full text-sm font-medium ${wasDone ? "bg-brand text-white" : mine.length ? "bg-gold-soft text-accent ring-2 ring-gold" : d === today ? "ring-1 ring-brand text-brand" : "bg-bg text-muted"}`}>
                  {wasDone ? <Check size={17} aria-hidden /> : dayNum(d)}
                </span>
                <span className="sr-only">{wasDone ? "aula feita" : mine.length ? "aula agendada" : "sem aula"}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {home.length > 0 && (
        <Link href="/aluno/exercicios" className="card card-link flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold-soft text-accent ring-1 ring-gold/40" aria-hidden><Dumbbell size={24} /></span>
          <span className="min-w-0 flex-1"><span className="block font-serif text-2xl leading-tight">Exercícios para casa</span><span className="block text-sm text-muted">{homeWeek.done >= homeWeek.goal ? "Semana completa. Parabéns!" : `${homeWeek.done} de ${homeWeek.goal} nesta semana`}</span></span>
          <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
        </Link>
      )}

      {coming.length > 1 && (
        <section>
          <SectionTitle icon={<CalendarDays />}>Em seguida</SectionTitle>
          <ul className="card divide-y divide-line p-0">
            {coming.slice(1).map((b) => (
              <li key={b.id} className="flex items-center gap-4 px-5 py-3.5">
                <span className="w-16 font-serif text-2xl">{hhmm(b.start_time)}</span>
                <span className="flex-1 leading-snug">{longDate(b.class_date).split(", ")[0]}<span className="block text-sm text-muted">{longDate(b.class_date).split(", ")[1]}</span></span>
                <Pill tone="brand">{whenLabel(daysUntil(today, b.class_date))}</Pill>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Avisos de agendamento">
        <SectionTitle icon={<Bell />} action={<Link href="/aluno/comunicados" className="flex min-h-11 items-center text-sm font-medium text-brand">Ver todos</Link>}>Seus avisos</SectionTitle>
        {noticeError ? (
          <p className="card text-sm text-muted">Não foi possível consultar os avisos agora.</p>
        ) : notices.length === 0 ? (
          <EmptyState icon={<Bell />} title="Tudo em dia">Nenhum aviso recente.</EmptyState>
        ) : (
          <ul className="card divide-y divide-line p-0">
            {notices.map((n) => (
              <li key={n.id} className="flex gap-3.5 px-5 py-3.5">
                <span className="mt-2 size-2 shrink-0 rounded-full bg-gold" aria-hidden />
                <div><p className="font-medium">{NOTICE[n.kind] ?? "Atualização de aula"}</p><p className="text-sm text-muted">{longDate(n.class_date)} · {hhmm(n.start_time)}</p></div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/aluno/estudio" className="card card-link flex items-center gap-5" aria-label="Conheça a Sara Zorzi e o estúdio">
        <Image src="/brand/fotos/sara-rosto.jpg" alt="Sara Zorzi" width={560} height={560} className="size-24 shrink-0 rounded-full object-cover ring-2 ring-gold ring-offset-4 ring-offset-card" />
        <div className="min-w-0"><p className="eyebrow">Quem cuida de você</p><p className="mt-1.5 font-serif text-3xl leading-tight">Sara Zorzi</p><p className="text-sm text-muted">Fisioterapeuta</p></div>
        <ChevronRight size={18} className="ml-auto shrink-0 text-muted/60" aria-hidden />
      </Link>

      <ul className="card divide-y divide-line p-0">
        <LinkRow href="/aluno/agendar#meus" icon={<CalendarClock />} title="Remarcar ou desmarcar" sub="Suas próximas aulas" />
        <LinkRow href="/aluno/aulas" icon={<History />} title="Histórico e reposições" sub="Presenças, faltas e aulas a repor" />
        <LinkRow href="/aluno/pagamentos" icon={<Wallet />} title="Pagamentos" sub="Suas mensalidades" />
        <LinkRow href="/aluno/jornada" icon={<Sparkles />} title="Minha jornada" sub="Sua evolução e suas conquistas" />
        {growth?.code && <LinkRow href="/aluno/indicar" icon={<HeartHandshake />} title="Indique um amigo" sub="Envie um convite para uma aula experimental" />}
      </ul>
      <InstallHint />
    </div>
  );
}
