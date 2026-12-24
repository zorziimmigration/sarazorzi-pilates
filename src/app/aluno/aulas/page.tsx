import Link from "next/link";
import { CalendarPlus, ChevronDown, History, RotateCcw } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { hhmm, listDate, monthYear, nowHHMM, shortDate, todayISO } from "@/lib/format";
import { bookingStatus, creditOrigin, creditStatus, CREDIT_SELECT, STATUS_BG, STATUS_LEGEND, type Booking, type Credit } from "@/lib/studio";

export default async function MinhasAulas() {
  const { sb, user } = await requireRole("student");
  const { data: me } = await sb.from("student_profile").select("id").eq("user_id", user.id).single();
  const today = todayISO(), now = nowHHMM();
  const [{ data: books }, { data: cs }] = await Promise.all([
    sb.from("bookings").select("*").eq("client_id", me!.id).order("class_date", { ascending: false }).order("start_time", { ascending: false }).limit(200),
    sb.from("makeup_credits").select(CREDIT_SELECT).eq("client_id", me!.id).order("created_at", { ascending: false }).limit(60),
  ]);
  const credits = ((cs ?? []) as unknown as Credit[]).map((c) => ({ ...c, s: creditStatus(c, today) }));
  const available = credits.filter((c) => c.s.key === "disponivel").length;
  // Histórico: aulas que já passaram e as desmarcadas, mesmo com data futura.
  const past = ((books ?? []) as Booking[]).filter((b) => b.class_date < today || (b.class_date === today && hhmm(b.start_time) <= now) || b.status.startsWith("cancelado"));
  const months = [...new Set(past.map((b) => b.class_date.slice(0, 7)))];
  const month = (m: string) => (
      <div key={m}><h3 className="mb-2 font-serif text-xl first-letter:uppercase">{monthYear(m + "-01")}</h3>
        <ul className="card divide-y divide-line p-0">{past.filter((b) => b.class_date.startsWith(m)).map((b) => {
          const s = b.status === "agendado" || b.status === "confirmado" ? { tone: "neutral" as const, label: "Aguardando registro" } : bookingStatus(b);
          return <li key={b.id} className="flex items-center gap-3.5 px-5 py-3.5"><span className={`h-10 w-1 shrink-0 rounded-full ${STATUS_BG[s.tone] ?? "bg-line"}`} aria-hidden /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{listDate(b.class_date)}</span><span className="block text-sm text-muted">{hhmm(b.start_time)}{b.original_date && `, remarcada de ${shortDate(b.original_date).slice(0, 5)}`}</span></span><Pill tone={s.tone}>{s.label}</Pill></li>;
        })}</ul></div>
  );
  return (
    <div className="space-y-7">
      <PageHeader title="Minhas aulas" sub="Seu histórico e suas reposições." />
      <section className="card-hero">
        <p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Reposições</p>
        <p className="mt-3 font-serif text-6xl leading-none">{available}</p>
        <p className="mt-2 text-white/85">{available === 1 ? "disponível para agendar" : "disponíveis para agendar"}</p>
        {available > 0 ? <Link href="/aluno/agendar?modo=reposicao" className="btn-gold mt-5 w-full"><CalendarPlus size={19} aria-hidden /> Agendar reposição</Link>
          : <p className="mt-4 border-t border-white/15 pt-4 text-sm text-white/80">Quando você desmarca uma aula dentro do prazo, ela aparece aqui para repor.</p>}
      </section>
      {credits.length > 0 && (
        <section><SectionTitle icon={<RotateCcw />}>Suas reposições</SectionTitle>
          <ul className="card divide-y divide-line p-0">{credits.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3.5"><span><span className="block font-medium">{creditOrigin(c)}</span><span className="block text-sm text-muted">{c.used ? `${c.s.key === "pendente" ? "Marcada para" : "Usada em"} ${shortDate(c.used.class_date)} às ${hhmm(c.used.start_time)}` : c.expires_on ? `Válida até ${shortDate(c.expires_on)}` : "Sem prazo para usar"}</span></span><Pill tone={c.s.tone}>{c.s.label}</Pill></li>)}</ul>
        </section>
      )}
      <section className="space-y-5">
        <SectionTitle icon={<History />}>Histórico</SectionTitle>
        {months.length === 0 ? <EmptyState icon={<History />} title="Seu histórico começa em breve">As aulas feitas aparecem aqui.</EmptyState> : <>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">{STATUS_LEGEND.filter((l) => l.tone !== "futura").map((l) => <li key={l.tone} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${STATUS_BG[l.tone]}`} aria-hidden />{l.label}</li>)}</ul>
          {months.slice(0, 2).map(month)}
          {months.length > 2 && <details className="sz-details group space-y-5"><summary className="btn w-full cursor-pointer border border-line bg-card text-brand">Ver meses anteriores <ChevronDown size={18} className="transition group-open:rotate-180" aria-hidden /></summary><div className="mt-5 space-y-5">{months.slice(2).map(month)}</div></details>}</>}
      </section>
    </div>
  );
}
