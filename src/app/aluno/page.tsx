import Link from "next/link";
import { CalendarPlus, CheckCircle2, ListChecks } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { InstallHint } from "@/components/install-hint";
import { longDate, hhmm, endTime, todayISO, nowHHMM, firstName } from "@/lib/format";

export default async function AlunoHome() {
  const { sb, user } = await requireRole("student");
  const { data: me } = await sb.from("student_profile").select("id, full_name").eq("user_id", user.id).single();
  const today = todayISO();
  const { data: upcoming } = await sb.from("bookings").select("id, class_date, start_time, status")
    .eq("client_id", me!.id).in("status", ["agendado", "confirmado"]).gte("class_date", today)
    .order("class_date").order("start_time").limit(5);
  const next = (upcoming ?? []).find((b) => b.class_date > today || hhmm(b.start_time) > nowHHMM());
  const monthStart = today.slice(0, 8) + "01";
  const { count } = await sb.from("bookings").select("id", { count: "exact", head: true })
    .eq("client_id", me!.id).in("status", ["presente", "reposicao"]).gte("class_date", monthStart);
  const { data: s } = await sb.from("student_settings").select("class_minutes").single();
  const { data: noticeData, error: noticeError } = await sb.rpc("my_booking_notices");
  const notices = (noticeData ?? []) as { id: string; kind: string; class_date: string; start_time: string }[];
  const noticeTitles: Record<string, string> = {
    confirmed: "Aula agendada", reminder_24h: "Lembrete: sua aula se aproxima",
    reminder_1h: "Sua aula começa em breve", rescheduled: "Horário atualizado", canceled: "Aula cancelada",
  };
  const name = firstName(me?.full_name);

  return (
    <div className="space-y-5">
      <div className="relative -mx-5 -mt-5 h-52 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/studio-hero.jpg" alt="Estúdio de pilates" className="h-full w-full object-cover object-[50%_65%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/10 to-transparent" />
      </div>
      <div className="-mt-10 relative">
        <h1 className="font-serif text-3xl">Olá{name ? `, ${name}` : ""}!</h1>
        <p className="text-muted">Seu momento de cuidar de você.</p>
      </div>

      <section className="relative overflow-hidden [&>*:not([aria-hidden])]:relative shadow-lg rounded-3xl bg-gradient-to-br from-[#5a95d3] to-[#4382c6] text-brand-ink p-6" aria-label="Sua próxima aula">
        <div className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-35" style={{ backgroundImage: "url(/brand/reformer.jpg)" }} aria-hidden />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#5a95d3]/90 via-[#4686c9]/75 to-[#3a76b8]/40" aria-hidden />
        <p className="text-xs tracking-widest opacity-80">SUA PRÓXIMA AULA</p>
        {next ? (
          <>
            <p className="mt-3 text-lg">{longDate(next.class_date)}</p>
            <p className="text-4xl font-semibold mt-1">{hhmm(next.start_time)} – {endTime(next.start_time, s?.class_minutes ?? 60)}</p>
            <p className="mt-3 flex items-center gap-2 text-sm opacity-90"><CheckCircle2 size={18} aria-hidden /> Agendamento confirmado</p>
          </>
        ) : (
          <p className="mt-3 text-lg">Você ainda não tem aulas agendadas. Que tal reservar seu próximo momento?</p>
        )}
      </section>

      {(count ?? 0) > 0 && (
        <p className="card text-center">Parabéns! Você já fez <strong>{count}</strong> {count === 1 ? "aula" : "aulas"} este mês. 🌿</p>
      )}

      <div className="grid gap-3">
        <Link href="/aluno/agendar" className="btn-primary h-14 text-base"><CalendarPlus size={20} aria-hidden /> Agendar minha aula</Link>
        <Link href="/aluno/agendar#meus" className="btn-soft h-14 text-base"><ListChecks size={20} aria-hidden /> Meus agendamentos</Link>
      </div>
      <section className="card space-y-3" aria-label="Avisos de agendamento">
        <h2 className="font-serif text-xl">Seus avisos</h2>
        {noticeError ? (
          <p className="text-sm text-muted">Não foi possível consultar os avisos agora.</p>
        ) : notices.length === 0 ? (
          <p className="text-sm text-muted">Nenhum aviso recente.</p>
        ) : (
          <ul className="divide-y divide-line">
            {notices.map((notice) => (
              <li key={notice.id} className="py-2">
                <p className="font-semibold text-sm">{noticeTitles[notice.kind] ?? "Atualização de aula"}</p>
                <p className="text-sm text-muted">{longDate(notice.class_date)} · {hhmm(notice.start_time)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <InstallHint />
    </div>
  );
}
