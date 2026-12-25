import { StudioVideo } from "@/components/studio-video";
import Link from "next/link";
import { FileSignature, AlertCircle, Bell, Cake, CalendarPlus, ChevronRight, ClipboardCheck, ClipboardList, HeartPulse, Megaphone, NotebookPen, ShieldAlert, Trash2, UserPlus } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, nowHHMM, longDate, greeting, hhmm, endTime, firstName, addDays, shortDate } from "@/lib/format";
import { risksByClient } from "@/lib/risk";
import { capital, checkinsOn, checkinText, strongPain } from "@/lib/checkin";
import { PainDot } from "@/components/checkin-line";
import { reevalDue } from "@/lib/clinical";
import { Avatar, PageHeader, SeatDots, SectionTitle } from "@/components/ui";
import { AskName } from "./ask-name";
import { markAllAlertsRead, postAnnouncement, deleteAnnouncement } from "./alerts-actions";

export default async function Central() {
  const { sb, user, role } = await requireRole("master");
  // "admin" é a conta da Sara; o Master vê o próprio nome
  const me = firstName(String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? "")) || (role === "admin" ? "Sara" : "");
  const requestTime = new Date();
  const today = todayISO(requestTime);
  const now = nowHHMM(requestTime);
  const [{ data: avail }, { data: books }, { data: s }, { data: clients }, { data: cancels }] = await Promise.all([
    sb.rpc("availability", { p_from: today, p_to: today }),
    sb.from("bookings").select("id, client_id, start_time, status, clients(full_name, email, photo_path)").eq("class_date", today).not("status", "in", "(cancelado,cancelado_tarde)"),
    sb.from("settings").select("class_minutes").single(),
    sb.from("clients").select("full_name, birth_date, status"),
    sb.from("bookings").select("id").in("status", ["cancelado", "cancelado_tarde"]).gte("updated_at", new Date(requestTime.getTime() - 86400000 * 2).toISOString()),
  ]);
  const minutes = s?.class_minutes ?? 50;
  // Evoluções pendentes: aulas dos últimos 3 dias já encerradas e sem registro.
  const [{ data: recent }, { data: evoDone }, { data: anams }] = await Promise.all([
    sb.from("bookings").select("id, client_id, class_date, start_time, clients(full_name, email, photo_path)")
      .gte("class_date", addDays(today, -2)).lte("class_date", today).in("status", ["agendado", "confirmado", "presente", "reposicao"])
      .order("class_date", { ascending: false }).order("start_time", { ascending: false }),
    sb.from("session_evolutions").select("booking_id").gte("session_date", addDays(today, -3)),
    sb.from("clinical_anamnesis").select("client_id, evaluated_on, reevaluation_days, clients(full_name, status)"),
  ]);
  const [{ data: alerts }, { data: anns }, { data: draft }, { count: published }] = await Promise.all([
    sb.from("staff_alerts").select("id, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(12),
    sb.from("studio_announcements").select("id, title, message, ends_on").gte("ends_on", today).order("created_at", { ascending: false }),
    sb.from("studio_term_draft").select("body").maybeSingle(),
    sb.from("studio_terms").select("version", { count: "exact", head: true }),
    sb.rpc("run_maintenance"), // rotina diária, no máximo uma vez por hora
  ]);
  const unread = (alerts ?? []).filter((a) => !a.read_at).length;
  const doneIds = new Set((evoDone ?? []).map((e) => e.booking_id));
  const pendingEvo = (recent ?? []).filter((b) => !doneIds.has(b.id) && (b.class_date < today || endTime(b.start_time, minutes) <= now)).slice(0, 8);
  const reevals = (anams ?? []).filter((a) => (a.clients as unknown as { status: string } | null)?.status === "ativo" && reevalDue(a, today)?.overdue);
  const slots = ((avail ?? []) as { start_time: string; capacity: number; booked: number; open: boolean }[]).filter((x) => x.capacity > 0 && (x.open || x.booked > 0));
  const withStudents = slots.filter((x) => x.booked > 0);
  const remaining = withStudents.filter((x) => endTime(x.start_time, minutes) > now);
  const next = remaining[0];
  const people = (t: string) => (books ?? []).filter((b) => b.start_time === t)
    .map((b) => { const c = b.clients as unknown as { full_name: string | null; email: string; photo_path: string | null }; return { name: c?.full_name || c?.email.split("@")[0], photo: c?.photo_path }; });
  const totalBooked = slots.reduce((a, x) => a + x.booked, 0);
  const totalCap = slots.reduce((a, x) => a + x.capacity, 0);
  const occ = totalCap ? Math.round((totalBooked / totalCap) * 100) : 0;
  const mmdd = today.slice(5);
  const birthdays = (clients ?? []).filter((c) => c.birth_date?.slice(5) === mmdd && c.status === "ativo");
  const minsTo = next ? (Number(hhmm(next.start_time).slice(0, 2)) * 60 + Number(next.start_time.slice(3, 5))) - (Number(now.slice(0, 2)) * 60 + Number(now.slice(3, 5))) : 0;
  const nextLabel = !next ? "" : minsTo <= 0 ? "Em andamento" : minsTo < 60 ? `Em ${minsTo} min` : `Em ${Math.floor(minsTo / 60)}h${minsTo % 60 ? String(minsTo % 60).padStart(2, "0") : ""}`;
  const termGaps = (draft?.body.match(/\[(PREENCHER|CONFIRMAR)/gi) ?? []).length;
  const attention = [
    ...(birthdays.map((b) => ({ icon: Cake, t: `Aniversário de ${firstName(b.full_name)}`, d: "Hoje é aniversário da sua aluna(o)." }))),
    ...((cancels?.length ?? 0) > 0 ? [{ icon: AlertCircle, t: cancels!.length === 1 ? "1 cancelamento recente" : `${cancels!.length} cancelamentos recentes`, d: "Nos últimos 2 dias. Vagas liberadas na agenda." }] : []),
  ];

  const [risks, checkins] = await Promise.all([risksByClient(sb, (books ?? []).map((b) => b.client_id)), checkinsOn(sb, today)]);
  const toCome = (books ?? []).filter((b) => endTime(b.start_time, minutes) > now && ["agendado", "confirmado", "presente", "reposicao"].includes(b.status))
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  // Dor forte hoje entra em "Atenção antes da aula"; as outras respostas ficam em "Como chegam hoje".
  const careful = toCome.filter((b) => risks[b.client_id]?.length || strongPain(checkins[b.id]));
  const arriving = toCome.filter((b) => checkins[b.id] && !strongPain(checkins[b.id]));
  const nextPeople = next ? people(next.start_time) : [];
  const alertItem = (a: NonNullable<typeof alerts>[number]) => (
    <li key={a.id}>
      <Link href={a.link ?? "/master"} className="flex gap-3.5 px-5 py-3.5 transition active:bg-brand-soft/70">
        <span className={`mt-2 size-2 shrink-0 rounded-full ${a.read_at ? "bg-line" : "bg-gold"}`} aria-hidden />
        <div className="min-w-0 flex-1"><p className={a.read_at ? "text-muted" : "font-medium"}>{a.title}{!a.read_at && <span className="sr-only"> (não lido)</span>}</p>{a.body && <p className="text-sm text-muted">{a.body}</p>}
          <p className="mt-0.5 text-xs text-muted">{new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(a.created_at))}</p></div>
      </Link>
    </li>
  );

  const evoItem = (b: (typeof pendingEvo)[number]) => {
    const c = b.clients as unknown as { full_name: string | null; email: string; photo_path: string | null };
    return (
      <li key={b.id}>
        <Link href={`/master/ficha/${b.client_id}?sessao=${b.id}&data=${b.class_date}`} className="flex items-center gap-3.5 px-5 py-3 transition active:bg-brand-soft/70">
          <Avatar name={c?.full_name || c?.email} photo={c?.photo_path} size="sm" />
          <div className="min-w-0 flex-1"><p className="font-medium leading-snug">{c?.full_name || c?.email}</p><p className="text-sm text-muted">{b.class_date === today ? "Hoje" : shortDate(b.class_date)} às {hhmm(b.start_time)}</p></div>
          <span className="rounded-full bg-brand-soft px-3 py-1.5 text-sm font-medium text-brand">Registrar</span>
        </Link>
      </li>
    );
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow={longDate(today)} title={me ? `${greeting(requestTime)}, ${me}` : greeting(requestTime)} />
      {!me && <AskName />}
      {published === 0 && (
        <Link href="/master/termo" className="card flex items-center gap-3.5 border-gold/45 bg-gold-soft">
          <FileSignature className="shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1"><span className="block font-medium">Contrato ainda não publicado</span><span className="block text-sm text-muted">{termGaps ? `${termGaps === 1 ? "Falta revisar 1 ponto" : `Faltam ${termGaps} pontos para revisar`}. ` : ""}Depois de publicado, cada aluno assina ao entrar no app.</span></span>
          <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
        </Link>
      )}

      {careful.length > 0 && (
        <section className="rounded-3xl border border-danger/45 bg-[#fdf3f1] py-4" aria-label="Atenção antes da aula">
          <h2 className="flex items-center gap-2.5 px-5 font-serif text-xl text-danger"><ShieldAlert size={21} aria-hidden /> Atenção antes da aula</h2>
          <ul className="mt-1 divide-y divide-danger/15">{careful.map((b) => { const c = b.clients as unknown as { full_name: string | null; email: string }; return (
            <li key={b.id}><Link href={strongPain(checkins[b.id]) ? `/master/ficha/${b.client_id}` : `/master/ficha/${b.client_id}?aba=aluno`} className="flex min-h-14 items-center gap-3 px-5 py-2.5"><span className="w-14 shrink-0 font-serif text-xl">{hhmm(b.start_time)}</span><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{c?.full_name || c?.email}</span>{strongPain(checkins[b.id]) && <span className="block text-sm font-medium leading-snug text-danger">Hoje: {checkinText(checkins[b.id])}{checkins[b.id].note && `. “${checkins[b.id].note}”`}</span>}{risks[b.client_id]?.length > 0 && <span className="block text-sm leading-snug">{risks[b.client_id].join(", ")}</span>}</span><ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden /></Link></li>); })}</ul>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <section className="card-hero flex flex-col p-0" aria-label="Próxima turma">
          <div className="relative h-48 shrink-0 overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)] lg:h-56" aria-hidden><StudioVideo /></div>
          <div className="relative flex flex-1 flex-col px-6 pb-6 pt-1">
            {next ? (
              <>
                <div className="relative flex items-center justify-between gap-3">
                  <p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Próxima turma</p>
                  <span className="rounded-full bg-gradient-to-r from-[#d3ab58] to-[#f3e0ad] px-3 py-1 text-xs font-semibold text-[#2a2008]">{nextLabel}</span>
                </div>
                <p className="relative mt-5 font-serif text-6xl leading-none">{hhmm(next.start_time)}</p>
                <p className="relative mt-2 text-white/80">até {endTime(next.start_time, minutes)}</p>
                <ul className="relative mt-5 space-y-2.5">
                  {nextPeople.map((p, i) => (
                    <li key={i} className="flex items-center gap-3"><span className="[&>span]:ring-offset-[#234d82]"><Avatar name={p.name} photo={p.photo} size="sm" /></span><span className="font-medium">{p.name}</span></li>
                  ))}
                </ul>
                <div className="relative mt-auto pt-5">
                  <div className="gold-rule mb-4 opacity-60" aria-hidden />
                  <div className="flex items-center justify-between text-sm text-white/85"><SeatDots light booked={next.booked} capacity={next.capacity} /><span>{next.booked} de {next.capacity} vagas</span></div>
                </div>
              </>
            ) : (
              <div className="relative my-auto pb-2 pt-1">
                <p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Agenda concluída</p>
                <p className="mt-3 font-serif text-3xl leading-tight">Nenhuma turma restante hoje.</p>
                <p className="mt-2 text-white/80">Aproveite seu descanso.</p>
              </div>
            )}
          </div>
        </section>

        <section className="card flex flex-col" aria-label="Seu dia">
          <dl className="grid grid-cols-2 gap-y-5">
            <Kpi n={totalBooked} l={totalBooked === 1 ? "aluno hoje" : "alunos hoje"} />
            <Kpi n={remaining.length} l={remaining.length === 1 ? "turma restante" : "turmas restantes"} />
            <Kpi n={`${Math.round((withStudents.length * minutes) / 60)}h`} l="de trabalho" />
            <Kpi n={`${occ}%`} l="de ocupação" />
          </dl>
          {slots.length > 0 && (
            <Link href="/master/agenda" className="mt-5 block border-t border-line pt-4" aria-label="Ocupação por horário. Abrir a agenda de hoje">
              <span className="flex h-20 items-end gap-1" aria-hidden>
                {slots.map((x) => {
                  const past = endTime(x.start_time, minutes) <= now;
                  const isNext = next?.start_time === x.start_time;
                  return (
                    <span key={x.start_time} className="flex h-full flex-1 flex-col justify-end gap-1.5">
                      <span className="relative flex-1 overflow-hidden rounded-md bg-brand-soft">
                        <span className={`sz-grow absolute inset-x-0 bottom-0 rounded-md ${isNext ? "bg-gradient-to-t from-[#c9a352] to-[#ecd59b]" : past ? "bg-[#a9bfd8]" : "bg-brand"}`} style={{ height: `${Math.min(100, (x.booked / x.capacity) * 100)}%` }} />
                      </span>
                      <span className={`text-center text-[10px] tabular-nums ${isNext ? "font-semibold text-accent" : "text-muted"}`}>{Number(x.start_time.slice(0, 2))}</span>
                    </span>
                  );
                })}
              </span>
              <span className="mt-2 flex items-center justify-between text-sm font-medium text-brand">Ver agenda de hoje <ChevronRight size={17} aria-hidden /></span>
            </Link>
          )}
        </section>
      </div>

      {arriving.length > 0 && (
        <section aria-label="Como chegam hoje">
          <SectionTitle icon={<HeartPulse />}>Como chegam hoje</SectionTitle>
          <ul className="card divide-y divide-line p-0">
            {arriving.map((b) => { const c = b.clients as unknown as { full_name: string | null; email: string }, k = checkins[b.id]; return (
              <li key={b.id}><Link href={`/master/ficha/${b.client_id}`} className="flex min-h-16 items-center gap-3.5 px-5 py-3 transition active:bg-brand-soft/70">
                <span className="w-14 shrink-0 font-serif text-xl">{hhmm(b.start_time)}</span><PainDot pain={k.pain} />
                <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{c?.full_name || c?.email}</span><span className="block text-sm leading-snug text-muted">{capital(checkinText(k))}</span>{k.note && <span className="block text-sm leading-snug">“{k.note}”</span>}</span>
                <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden /></Link></li>); })}
          </ul>
        </section>
      )}

      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Ações rápidas">
        <Quick href="/master/agenda" icon={CalendarPlus} l="Agendar" />
        <Quick href="/master/alunos?novo=1" icon={UserPlus} l="Novo aluno" />
        <Quick href="/master/agenda" icon={ClipboardCheck} l="Presença" />
        <Quick href="/master/anamneses" icon={ClipboardList} l="Anamneses" />
      </nav>

      <div className="grid items-start gap-7 lg:grid-cols-2">
        <div className="space-y-7">
          {pendingEvo.length > 0 && (
            <section>
              <SectionTitle icon={<NotebookPen />}>Registrar evolução</SectionTitle>
              <ul className="card divide-y divide-line p-0">
                {pendingEvo.slice(0, 4).map(evoItem)}
              </ul>
              {pendingEvo.length > 4 && <details className="sz-details mt-3"><summary className="rounded-2xl bg-brand-soft px-5 text-sm font-medium text-brand">Mais {pendingEvo.length - 4} para registrar</summary><ul className="card mt-3 divide-y divide-line p-0">{pendingEvo.slice(4).map(evoItem)}</ul></details>}
            </section>
          )}

          {(reevals.length > 0 || attention.length > 0) && (
            <section>
              <SectionTitle icon={<AlertCircle />}>Merece sua atenção</SectionTitle>
              <ul className="card divide-y divide-line p-0">
                {attention.map((a, i) => (
                  <li key={i} className="flex items-center gap-3.5 px-5 py-3.5"><Badge icon={a.icon} /><div><p className="font-medium">{a.t}</p><p className="text-sm text-muted">{a.d}</p></div></li>
                ))}
                {reevals.map((a) => (
                  <li key={a.client_id}><Link href={`/master/ficha/${a.client_id}`} className="flex items-center gap-3.5 px-5 py-3.5"><Badge icon={AlertCircle} /><span className="flex-1"><span className="block font-medium">{(a.clients as unknown as { full_name: string | null } | null)?.full_name ?? "Aluno"}</span><span className="block text-sm text-muted">Reavaliação vencida</span></span><ChevronRight size={18} className="text-muted/60" aria-hidden /></Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-7">
          <section id="avisos" className="scroll-mt-44 md:scroll-mt-8">
            <SectionTitle icon={<Bell />} action={unread > 0 && <form action={markAllAlertsRead}><button className="min-h-11 text-sm font-medium text-brand">Marcar como lidos</button></form>}>
              Avisos {unread > 0 && <span className="rounded-full bg-accent px-2.5 py-1 font-sans text-xs font-semibold leading-none text-white">{unread}<span className="sr-only"> não lidos</span></span>}
            </SectionTitle>
            {(alerts ?? []).length === 0 ? (
              <p className="card text-sm text-muted">Nenhum aviso ainda. Aqui aparecem matrículas, anamneses preenchidas, agendamentos e cancelamentos dos alunos.</p>
            ) : (
              <div className="card overflow-hidden p-0">
                <ul className="divide-y divide-line">{(alerts ?? []).slice(0, 5).map(alertItem)}</ul>
                {(alerts ?? []).length > 5 && <details className="sz-details border-t border-line"><summary className="px-5 text-sm font-medium text-brand">Ver avisos anteriores</summary><ul className="divide-y divide-line border-t border-line">{(alerts ?? []).slice(5).map(alertItem)}</ul></details>}
              </div>
            )}
          </section>

          <section>
            <SectionTitle icon={<Megaphone />} action={<Link href="/master/comunicados" className="flex min-h-11 items-center text-sm font-medium text-brand">Ver todos</Link>}>Comunicado aos alunos</SectionTitle>
            <div className="card space-y-4">
              {(anns ?? []).map((n) => (
                <div key={n.id} className="flex items-start gap-2 rounded-2xl bg-gold-soft py-3 pl-4 pr-1 ring-1 ring-inset ring-gold/35">
                  <p className="flex-1 whitespace-pre-line text-sm">{n.title && <span className="block font-medium">{n.title}</span>}{n.message}<span className="mt-1 block text-xs text-muted">Aparece até {shortDate(n.ends_on)}</span></p>
                  <form action={deleteAnnouncement.bind(null, n.id)}><button className="grid size-11 place-items-center rounded-full text-muted" aria-label="Remover comunicado"><Trash2 size={17} /></button></form>
                </div>
              ))}
              <form action={postAnnouncement} className="space-y-3">
                <textarea name="message" aria-label="Mensagem" required maxLength={400} rows={3} className="input h-auto py-3" placeholder="Ex.: Dia 24 o estúdio não abre. Boas festas!" />
                <div className="flex gap-3">
                  <select name="days" className="input w-auto" defaultValue="7" aria-label="Por quantos dias">
                    <option value="1">Só hoje</option><option value="3">3 dias</option><option value="7">7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option>
                  </select>
                  <button className="btn-primary flex-1">Publicar</button>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
function Kpi({ n, l }: { n: number | string; l: string }) {
  return <div className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{l}</dt><dd className="font-serif text-[2.6rem] leading-none">{n}</dd></div>;
}
function Badge({ icon: Icon }: { icon: React.ElementType }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gold-soft text-accent ring-1 ring-inset ring-gold/35"><Icon size={19} aria-hidden /></span>;
}
function Quick({ href, icon: Icon, l }: { href: string; icon: React.ElementType; l: string }) {
  return <Link href={href} className="card card-link flex flex-col items-center gap-2.5 px-2 py-5 text-center text-sm font-medium"><span className="grid size-12 place-items-center rounded-full bg-gradient-to-br from-[#3d72b0] to-[#1b3d69] text-[#f3dfae]"><Icon size={21} strokeWidth={1.7} aria-hidden /></span>{l}</Link>;
}
