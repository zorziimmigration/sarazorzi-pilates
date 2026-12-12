import Link from "next/link";
import { CalendarPlus, UserPlus, ClipboardCheck, Users, CalendarDays, Clock, PieChart, AlertCircle, Cake } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, nowHHMM, longDate, greeting, hhmm, endTime, firstName, addDays, shortDate } from "@/lib/format";
import { reevalDue } from "@/lib/clinical";
import { NotebookPen } from "lucide-react";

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
