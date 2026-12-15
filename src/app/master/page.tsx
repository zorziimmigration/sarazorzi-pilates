import Link from "next/link";
import { CalendarPlus, UserPlus, ClipboardCheck, Users, CalendarDays, Clock, PieChart, AlertCircle, Cake } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, nowHHMM, longDate, greeting, hhmm, endTime, firstName, addDays, shortDate } from "@/lib/format";
import { reevalDue } from "@/lib/clinical";
import { NotebookPen, Bell, Megaphone, Trash2 } from "lucide-react";
import { markAllAlertsRead, postAnnouncement, deleteAnnouncement } from "./alerts-actions";

export default async function Central() {
  const { sb } = await requireRole("master");
  const requestTime = new Date();
  const today = todayISO(requestTime);
  const now = nowHHMM(requestTime);
  const [{ data: avail }, { data: books }, { data: s }, { data: clients }, { data: cancels }] = await Promise.all([
    sb.rpc("availability", { p_from: today, p_to: today }),
    sb.from("bookings").select("start_time, status, clients(full_name, email)").eq("class_date", today).not("status", "in", "(cancelado,cancelado_tarde)"),
    sb.from("settings").select("class_minutes").single(),
    sb.from("clients").select("full_name, birth_date, status"),
    sb.from("bookings").select("id").in("status", ["cancelado", "cancelado_tarde"]).gte("updated_at", new Date(requestTime.getTime() - 86400000 * 2).toISOString()),
  ]);
  const minutes = s?.class_minutes ?? 60;
  // Evoluções pendentes: aulas dos últimos 3 dias já encerradas e sem registro.
  const [{ data: recent }, { data: evoDone }, { data: anams }] = await Promise.all([
    sb.from("bookings").select("id, client_id, class_date, start_time, clients(full_name, email)")
      .gte("class_date", addDays(today, -2)).lte("class_date", today).in("status", ["agendado", "confirmado", "presente", "reposicao"])
      .order("class_date", { ascending: false }).order("start_time", { ascending: false }),
    sb.from("session_evolutions").select("booking_id").gte("session_date", addDays(today, -3)),
    sb.from("clinical_anamnesis").select("client_id, evaluated_on, reevaluation_days, clients(full_name, status)"),
  ]);
  const [{ data: alerts }, { data: anns }] = await Promise.all([
    sb.from("staff_alerts").select("id, title, body, link, created_at, read_at").order("created_at", { ascending: false }).limit(12),
    sb.from("studio_announcements").select("id, message, ends_on").gte("ends_on", today).order("created_at", { ascending: false }),
  ]);
  const unread = (alerts ?? []).filter((a) => !a.read_at).length;
  const doneIds = new Set((evoDone ?? []).map((e) => e.booking_id));
  const pendingEvo = (recent ?? []).filter((b) => !doneIds.has(b.id) && (b.class_date < today || endTime(b.start_time, minutes) <= now)).slice(0, 8);
  const reevals = (anams ?? []).filter((a) => (a.clients as unknown as { status: string } | null)?.status === "ativo" && reevalDue(a, today)?.overdue);
  const slots = ((avail ?? []) as { start_time: string; capacity: number; booked: number }[]).filter((x) => x.capacity > 0);
  const withStudents = slots.filter((x) => x.booked > 0);
  const remaining = withStudents.filter((x) => endTime(x.start_time, minutes) > now);
  const next = remaining[0];
  const names = (t: string) => (books ?? []).filter((b) => b.start_time === t)
    .map((b) => { const c = b.clients as unknown as { full_name: string | null; email: string }; return firstName(c?.full_name) || c?.email.split("@")[0]; });
  const totalBooked = slots.reduce((a, x) => a + x.booked, 0);
  const totalCap = slots.reduce((a, x) => a + x.capacity, 0);
  const occ = totalCap ? Math.round((totalBooked / totalCap) * 100) : 0;
  const mmdd = today.slice(5);
  const birthdays = (clients ?? []).filter((c) => c.birth_date?.slice(5) === mmdd && c.status === "ativo");
  const minsTo = next ? (Number(hhmm(next.start_time).slice(0, 2)) * 60 + Number(next.start_time.slice(3, 5))) - (Number(now.slice(0, 2)) * 60 + Number(now.slice(3, 5))) : 0;
  const nextLabel = !next ? "" : minsTo <= 0 ? "EM ANDAMENTO" : minsTo < 60 ? `EM ${minsTo} MINUTOS` : `ÀS ${hhmm(next.start_time)}`;
  const attention = [
    ...(birthdays.map((b) => ({ icon: Cake, t: `Aniversário de ${firstName(b.full_name)}`, d: "Hoje é aniversário da sua aluna(o)." }))),
    ...((cancels?.length ?? 0) > 0 ? [{ icon: AlertCircle, t: `${cancels!.length} cancelamento(s) recente(s)`, d: "Nos últimos 2 dias. Vagas liberadas na agenda." }] : []),
  ];

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs tracking-widest text-muted">SARA ZORZI · PILATES</p>
        <h1 className="font-serif text-3xl">{greeting(requestTime)}, Sara!</h1>
        <p className="text-muted">{longDate(today)}</p>
      </header>

      <section className="relative overflow-hidden [&>*:not([aria-hidden])]:relative shadow-lg rounded-3xl bg-gradient-to-br from-[#5a95d3] to-[#4382c6] text-brand-ink p-6">
        <div className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: "url(/brand/reformer.jpg)" }} aria-hidden />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#5a95d3]/90 via-[#4686c9]/75 to-[#3a76b8]/40" aria-hidden />
        {next ? (
          <>
            <p className="text-xs tracking-widest opacity-80">PRÓXIMA TURMA · {nextLabel}</p>
            <p className="text-4xl font-semibold mt-2">{hhmm(next.start_time)} – {endTime(next.start_time, minutes)}</p>
            <p className="mt-2">{names(next.start_time).join(", ")}</p>
            <p className="text-right text-sm opacity-85 mt-2">{next.booked}/{next.capacity} vagas</p>
          </>
        ) : <p className="text-lg">Nenhuma turma restante hoje. Aproveite seu descanso. 🌿</p>}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Kpi icon={Users} n={totalBooked} l="Alunos hoje" />
        <Kpi icon={CalendarDays} n={remaining.length} l="Turmas restantes" />
        <Kpi icon={Clock} n={`${Math.round((withStudents.length * minutes) / 60)}h`} l="Horas de trabalho" />
        <Kpi icon={PieChart} n={`${occ}%`} l="Ocupação do dia" />
      </div>

      {pendingEvo.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2">Registrar evolução</h2>
          <ul className="card divide-y divide-line p-0">
            {pendingEvo.map((b) => {
              const c = b.clients as unknown as { full_name: string | null; email: string };
              return (
                <li key={b.id}>
                  <Link href={`/master/ficha/${b.client_id}?sessao=${b.id}&data=${b.class_date}`} className="flex items-center gap-3 p-4">
                    <NotebookPen size={20} className="text-accent shrink-0" aria-hidden />
                    <div className="flex-1"><p className="font-medium">{c?.full_name || c?.email}</p><p className="text-sm text-muted">{b.class_date === today ? "Hoje" : shortDate(b.class_date)} · {hhmm(b.start_time)} · sessão encerrada</p></div>
                    <span className="text-sm text-brand">Registrar</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {reevals.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2">Reavaliações vencidas</h2>
          <ul className="card divide-y divide-line p-0">
            {reevals.map((a) => (
              <li key={a.client_id}><Link href={`/master/ficha/${a.client_id}`} className="flex gap-3 p-4"><AlertCircle size={20} className="text-accent shrink-0" aria-hidden /><span>{(a.clients as unknown as { full_name: string | null } | null)?.full_name ?? "Aluno"}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      {attention.length > 0 && (
        <section>
          <h2 className="font-semibold mb-2">Atenção necessária</h2>
          <ul className="card divide-y divide-line p-0">
            {attention.map((a, i) => (
              <li key={i} className="flex gap-3 p-4"><a.icon size={20} className="text-accent shrink-0" aria-hidden /><div><p className="font-medium">{a.t}</p><p className="text-sm text-muted">{a.d}</p></div></li>
            ))}
          </ul>
        </section>
      )}

      <section id="avisos" className="scroll-mt-20">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2"><Bell size={18} className="text-accent" aria-hidden /> Avisos {unread > 0 && <span className="rounded-full bg-accent px-2 text-xs text-white">{unread}</span>}</h2>
          {unread > 0 && <form action={markAllAlertsRead}><button className="text-sm text-brand">Marcar todos como lidos</button></form>}
        </div>
        {(alerts ?? []).length === 0 ? (
          <p className="card text-sm text-muted">Nenhum aviso ainda. Aqui aparecem matrículas, anamneses preenchidas, agendamentos e cancelamentos dos alunos.</p>
        ) : (
          <ul className="card divide-y divide-line p-0">
            {(alerts ?? []).map((a) => (
              <li key={a.id}>
                <Link href={a.link ?? "/master"} className={`flex gap-3 p-4 ${a.read_at ? "opacity-60" : ""}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.read_at ? "bg-line" : "bg-accent"}`} aria-hidden />
                  <div className="flex-1"><p className="font-medium">{a.title}</p>{a.body && <p className="text-sm text-muted">{a.body}</p>}</div>
                  <span className="text-xs text-muted whitespace-nowrap">{new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(a.created_at))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-semibold mb-2 flex items-center gap-2"><Megaphone size={18} className="text-accent" aria-hidden /> Comunicado para os alunos</h2>
        <div className="card space-y-3">
          {(anns ?? []).map((n) => (
            <div key={n.id} className="flex items-start gap-2 rounded-xl bg-[#fff8e8] p-3">
              <p className="flex-1 text-sm whitespace-pre-line">{n.message}<span className="block text-xs text-muted mt-1">Aparece até {shortDate(n.ends_on)}</span></p>
              <form action={deleteAnnouncement.bind(null, n.id)}><button className="p-1 text-muted" aria-label="Remover comunicado"><Trash2 size={16} /></button></form>
            </div>
          ))}
          <form action={postAnnouncement} className="space-y-2">
            <textarea name="message" required maxLength={400} rows={2} className="input h-auto py-2" placeholder="Ex.: Dia 24 o estúdio não abre. Boas festas!" />
            <div className="flex gap-2">
              <select name="days" className="input w-auto" defaultValue="7" aria-label="Por quantos dias">
                <option value="1">Só hoje</option><option value="3">3 dias</option><option value="7">7 dias</option><option value="15">15 dias</option><option value="30">30 dias</option>
              </select>
              <button className="btn-primary flex-1">Publicar banner</button>
            </div>
          </form>
        </div>
      </section>

      <section>
        <h2 className="font-semibold mb-2">Ações rápidas</h2>
        <div className="grid grid-cols-3 gap-3">
          <Quick href="/master/agenda" icon={CalendarPlus} l="Agendar" />
          <Quick href="/master/alunos?novo=1" icon={UserPlus} l="Novo aluno" />
          <Quick href="/master/agenda" icon={ClipboardCheck} l="Presença" />
        </div>
      </section>
    </div>
  );
}
function Kpi({ icon: Icon, n, l }: { icon: React.ElementType; n: number | string; l: string }) {
  return <div className="card"><Icon size={18} className="text-muted" aria-hidden /><p className="text-3xl font-semibold mt-2">{n}</p><p className="text-sm text-muted">{l}</p></div>;
}
function Quick({ href, icon: Icon, l }: { href: string; icon: React.ElementType; l: string }) {
  return <Link href={href} className="card flex flex-col items-center gap-2 py-5 text-sm"><Icon size={22} className="text-brand" aria-hidden />{l}</Link>;
}
