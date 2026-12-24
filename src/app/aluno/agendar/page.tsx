import Link from "next/link";
import { History, X } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { Booker, type Mode } from "@/components/booker";
import { LinkRow, PageHeader } from "@/components/ui";
import { hhmm, longDate, nowHHMM, todayISO } from "@/lib/format";
import { creditStatus, CREDIT_SELECT, type Credit } from "@/lib/studio";
import { MyBookings } from "./my-bookings";

export default async function Agendar({ searchParams }: { searchParams: Promise<{ d?: string; modo?: string; remarcar?: string }> }) {
  const { sb, user } = await requireRole("student");
  const q = await searchParams, today = todayISO(), now = nowHHMM();
  const { data: me } = await sb.from("student_profile").select("id").eq("user_id", user.id).single();
  const [{ data: s }, { data: mine }, { data: credits }] = await Promise.all([
    sb.from("student_settings").select("*").single(),
    sb.from("bookings").select("*").eq("client_id", me!.id).in("status", ["agendado", "confirmado"]).gte("class_date", today).order("class_date").order("start_time"),
    sb.from("makeup_credits").select(CREDIT_SELECT).eq("client_id", me!.id).is("used_booking_id", null),
  ]);
  const items = (mine ?? []).filter((b) => b.class_date > today || hhmm(b.start_time) > now);
  const available = ((credits ?? []) as unknown as Credit[]).filter((c) => creditStatus(c, today).key === "disponivel").length;
  const moving = q.remarcar ? items.find((b) => b.id === q.remarcar) : undefined;
  const mode: Mode = moving ? { kind: "remarcar", id: moving.id, date: moving.class_date, time: moving.start_time } : q.modo === "reposicao" && available > 0 ? { kind: "reposicao" } : { kind: "normal" };
  const minutes = s?.class_minutes ?? 50, hours = s?.cancel_limit_hours ?? 2;
  return (
    <div className="space-y-7">
      <PageHeader title={mode.kind === "remarcar" ? "Remarcar aula" : mode.kind === "reposicao" ? "Agendar reposição" : "Reserve seu momento"}
        sub={moving ? `${longDate(moving.class_date)}, às ${hhmm(moving.start_time)}` : undefined}
        action={mode.kind === "normal" ? undefined : <Link href="/aluno/agendar" className="btn-soft size-11 px-0" aria-label="Voltar para agendar aula"><X size={19} /></Link>} />
      {mode.kind === "normal" && available > 0 && (
        <Link href="?modo=reposicao" className="card flex items-center gap-4 border-gold/45 bg-gold-soft"><span className="font-serif text-4xl leading-none text-accent">{available}</span><span className="flex-1"><span className="block font-medium leading-snug">{available === 1 ? "Reposição disponível" : "Reposições disponíveis"}</span><span className="block text-sm text-muted">Toque para escolher o dia</span></span></Link>
      )}
      <Booker key={mode.kind + (moving?.id ?? "") + (q.d ?? "")} minutes={minutes} maxDays={s?.max_days_ahead ?? 30} studio={s?.studio_name ?? "Sara Zorzi"} mode={mode} day={q.d && /^\d{4}-\d{2}-\d{2}$/.test(q.d) ? q.d : undefined} />
      {mode.kind === "normal" && <MyBookings items={items} minutes={minutes} cancelHours={hours} />}
      <ul className="card divide-y divide-line p-0"><LinkRow href="/aluno/aulas" icon={<History />} title="Histórico e reposições" sub="Presenças, faltas e aulas a repor" /></ul>
    </div>
  );
}
