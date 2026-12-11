import Link from "next/link";
import { CalendarPlus, UserPlus, ClipboardCheck, Users, CalendarDays, Clock, PieChart, AlertCircle, Cake, ArrowUpRight } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, nowHHMM, longDate, greeting, hhmm, endTime, firstName } from "@/lib/format";

export default async function Central() {
  const { sb } = await requireRole("master");
  const today = todayISO();
  const now = nowHHMM();
  const [{ data: avail }, { data: books }, { data: s }, { data: clients }, { data: cancels }] = await Promise.all([
    sb.rpc("availability", { p_from: today, p_to: today }),
    sb.from("bookings").select("start_time, status, clients(full_name, email)").eq("class_date", today).not("status", "in", "(cancelado,cancelado_tarde)"),
    sb.from("settings").select("class_minutes").single(),
    sb.from("clients").select("full_name, birth_date, status"),
    sb.from("bookings").select("id").in("status", ["cancelado", "cancelado_tarde"]).gte("updated_at", new Date(Date.now() - 86400000 * 2).toISOString()),
  ]);
  const minutes = s?.class_minutes ?? 60;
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
    <div className="space-y-8 pb-6">
      <header className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-[.22em] text-muted">Sara Zorzi · Pilates</p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl">{greeting()}, Sarah.</h1>
            <p className="mt-1 text-sm text-muted">{longDate(today)}</p>
          </div>
          <span className="mb-1 inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-2 text-xs font-medium text-muted">
            <span className="h-2 w-2 rounded-full bg-ok" /> Estúdio em atividade
          </span>
        </div>
      </header>

      <section className="relative overflow-hidden rounded-[2rem] bg-brand p-6 text-brand-ink shadow-lg sm:p-8" aria-label="Próxima turma">
        <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-7 h-36 w-36 rounded-full border border-white/10" />
        <div className="relative">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[.2em] opacity-75">
            <Clock size={14} aria-hidden /> Próxima turma
            {next && <span className="rounded-full bg-white/15 px-2.5 py-1 tracking-wider">{nextLabel}</span>}
          </div>
          {next ? (
            <>
              <p className="mt-5 font-serif text-5xl leading-none sm:text-6xl">{hhmm(next.start_time)}<span className="px-2 text-2xl opacity-60">–</span>{endTime(next.start_time, minutes)}</p>
              <p className="mt-4 max-w-xl text-sm leading-relaxed opacity-85">{names(next.start_time).join(" · ") || "Nenhum aluno listado"}</p>
              <div className="mt-6 flex items-center justify-between border-t border-white/20 pt-4 text-sm">
                <span className="opacity-75">Ocupação da turma</span>
                <strong className="font-semibold">{next.booked} de {next.capacity} vagas</strong>
              </div>
            </>
          ) : (
            <div className="mt-5">
              <p className="font-serif text-3xl">Um respiro na agenda.</p>
              <p className="mt-2 text-sm opacity-80">Nenhuma turma restante hoje. Aproveite seu descanso.</p>
            </div>
          )}
        </div>
      </section>

      <section aria-label="Resumo do dia">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-2xl">Seu dia em números</h2>
          <span className="text-xs text-muted">Hoje</span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Users} n={totalBooked} l="Alunos hoje" />
          <Kpi icon={CalendarDays} n={remaining.length} l="Turmas restantes" />
          <Kpi icon={Clock} n={`${Math.round((withStudents.length * minutes) / 60)}h`} l="Horas de trabalho" />
          <Kpi icon={PieChart} n={`${occ}%`} l="Ocupação do dia" />
        </div>
      </section>

      {attention.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-2xl">Atenção especial</h2>
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-ink">{attention.length} aviso(s)</span>
          </div>
          <ul className="overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
            {attention.map((a, i) => (
              <li key={i} className="flex gap-3 p-4 not-last:border-b not-last:border-line">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand"><a.icon size={18} aria-hidden /></span>
                <div><p className="font-medium">{a.t}</p><p className="mt-0.5 text-sm text-muted">{a.d}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-2xl">Acesso rápido</h2>
          <span className="text-xs text-muted">Gestão do estúdio</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Quick href="/master/agenda" icon={CalendarPlus} l="Agendar" />
          <Quick href="/master/alunos?novo=1" icon={UserPlus} l="Novo aluno" />
          <Quick href="/master/agenda" icon={ClipboardCheck} l="Presença" />
        </div>
      </section>

      <Link href="/master/ajustes" className="group flex items-center justify-between rounded-2xl border border-line bg-surface-raised px-4 py-4 text-sm transition hover:border-brand/40">
        <span className="text-muted">Personalize os horários e as regras do estúdio</span>
        <ArrowUpRight size={18} className="text-brand transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}
function Kpi({ icon: Icon, n, l }: { icon: React.ElementType; n: number | string; l: string }) {
  return (
    <div className="card flex min-h-32 flex-col justify-between rounded-2xl p-4 sm:p-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand"><Icon size={17} aria-hidden /></span>
      <div className="mt-4"><p className="font-serif text-3xl leading-none tracking-tight">{n}</p><p className="mt-1.5 text-xs text-muted sm:text-sm">{l}</p></div>
    </div>
  );
}
function Quick({ href, icon: Icon, l }: { href: string; icon: React.ElementType; l: string }) {
  return (
    <Link href={href} className="group flex min-h-28 flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-card px-2 py-4 text-center text-xs font-medium shadow-sm transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md sm:text-sm">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-brand-ink"><Icon size={19} aria-hidden /></span>
      {l}
    </Link>
  );
}
