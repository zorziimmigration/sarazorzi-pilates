"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarDays, ChevronDown, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { EmptyState, Pill, SectionTitle } from "@/components/ui";
import { listDate, hhmm, endTime, friendlyError } from "@/lib/format";
import { bookingStatus, type Booking } from "@/lib/studio";

/** Horas que faltam para a aula, no horário de Brasília. */
const hoursTo = (b: Booking) => (Date.parse(`${b.class_date}T${hhmm(b.start_time)}:00-03:00`) - Date.now()) / 36e5;

const FIRST = 3;

export function MyBookings({ items, minutes, cancelHours }: { items: Booking[]; minutes: number; cancelHours: number }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState<{ id: string; late: boolean; to: "cancelar" | "remarcar" } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [all, setAll] = useState(false);
  const router = useRouter();
  const cancel = (b: Booking) => start(async () => {
    const sb = supabaseBrowser();
    const { error } = await sb.rpc("cancel_booking", { p_id: b.id });
    if (error) { setMsg({ ok: false, text: friendlyError(error.message) }); return; }
    const { count } = b.is_makeup ? { count: 0 } : await sb.from("makeup_credits").select("id", { count: "exact", head: true }).eq("source_booking_id", b.id);
    setAsk(null); setMsg({ ok: true, text: count ? "Aula desmarcada. Você ganhou uma reposição." : "Aula desmarcada." }); router.refresh();
  });
  const act = (b: Booking, to: "cancelar" | "remarcar") => {
    setMsg(null);
    const late = hoursTo(b) < cancelHours;
    if (to === "remarcar" && !late) router.push(`/aluno/agendar?remarcar=${b.id}`); else setAsk({ id: b.id, late, to });
  };
  return (
    <section id="meus" className="scroll-mt-44 md:scroll-mt-8">
      <SectionTitle icon={<CalendarDays />}>Minhas aulas</SectionTitle>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`mb-3 rounded-2xl px-4 py-3 text-sm ${msg.ok ? "bg-ok/10 text-ok" : "bg-danger/10 text-danger"}`}>{msg.text}</p>}
      {items.length === 0 ? <EmptyState icon={<CalendarDays />} title="Nenhuma aula marcada">Escolha um dia e um horário acima.</EmptyState> : (
        <ul className="space-y-3">
          {(all ? items : items.slice(0, FIRST)).map((b) => {
            const a = ask?.id === b.id ? ask : null;
            return (
              <li key={b.id} className="card">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="font-serif text-3xl leading-none">{hhmm(b.start_time)}</p><p className="mt-1.5">{listDate(b.class_date)}</p><p className="text-sm text-muted">Até {endTime(b.start_time, minutes)}{b.schedule_id && !b.original_date ? ", horário fixo" : ""}</p></div>
                  {bookingStatus(b).tone !== "futura" && <Pill tone={bookingStatus(b).tone}>{bookingStatus(b).label}</Pill>}
                </div>
                {a ? (
                  <div className="mt-4 space-y-3 border-t border-line pt-4">
                    <p className="text-sm">{a.to === "remarcar" ? `O prazo para remarcar terminou ${cancelHours}h antes da aula. Fale com o estúdio se precisar de ajuda.`
                      : a.late ? `Faltam menos de ${cancelHours}h. Se desmarcar agora, a aula não gera reposição.`
                      : b.is_makeup ? "Sua reposição volta a ficar disponível." : "A vaga será liberada para outro aluno."}</p>
                    <div className="flex gap-2"><button className="btn-soft flex-1" onClick={() => setAsk(null)}>{a.to === "remarcar" ? "Entendi" : "Manter aula"}</button>{a.to === "cancelar" && <button className="btn flex-1 bg-danger text-white" disabled={pending} onClick={() => cancel(b)}>{pending ? "Desmarcando…" : "Desmarcar"}</button>}</div>
                  </div>
                ) : <div className="mt-4 flex gap-2"><button className="btn-soft flex-1" onClick={() => act(b, "remarcar")}><CalendarClock size={18} aria-hidden /> Remarcar</button><button className="btn flex-1 text-danger" onClick={() => act(b, "cancelar")}><X size={18} aria-hidden /> Desmarcar</button></div>}
              </li>
            );
          })}
        </ul>
      )}
      {items.length > FIRST && <button className="btn mt-3 w-full border border-line bg-card text-brand" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Mostrar só as próximas" : `Ver todas as ${items.length} aulas`}<ChevronDown size={18} className={`transition ${all ? "rotate-180" : ""}`} aria-hidden /></button>}
      <p className="mt-3 px-1 text-sm text-muted">Remarque ou desmarque até {cancelHours}h antes. <Link href="/aluno/termo" className="font-medium text-brand">Ver as regras</Link></p>
    </section>
  );
}
