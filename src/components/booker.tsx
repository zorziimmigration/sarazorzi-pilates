"use client";
import { scrollToTop } from "@/lib/page-scroll";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Check, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { addDays, dayNum, weekdayShort, mondayOf, monthYear, todayISO, hhmm, endTime, longDate, friendlyError, nowHHMM } from "@/lib/format";

type Slot = { class_date: string; start_time: string; capacity: number; booked: number; mine: boolean; kind: string; closed: string | null; waiting: boolean };
export type Mode = { kind: "normal" } | { kind: "reposicao" } | { kind: "remarcar"; id: string; date: string; time: string };
const PERIODS: [string, (h: number) => boolean][] = [["Manhã", (h) => h < 12], ["Tarde", (h) => h >= 12 && h < 18], ["Noite", (h) => h >= 18]];
const firstDay = (today: string) => { const m = mondayOf(today); return today > addDays(m, 4) ? addDays(m, 7) : today; };

export function Booker({ minutes, maxDays, studio, mode, day: asked }: { minutes: number; maxDays: number; studio: string; mode: Mode; day?: string }) {
  const router = useRouter();
  const today = todayISO(), lastDay = addDays(today, maxDays);
  const [day, setDay] = useState(asked && asked >= today && asked <= lastDay ? asked : firstDay(today));
  const week = mondayOf(day);
  const [data, setData] = useState<{ week: string; slots: Slot[] } | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [usedCredit, setUsedCredit] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const confirmRef = useRef<HTMLDivElement>(null);
  const [reload, setReload] = useState(0);
  const refresh = () => setReload((v) => v + 1);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabaseBrowser().rpc("availability", { p_from: week, p_to: addDays(week, 5) });
      if (!active) return;
      if (error) { setErr("Sem conexão. Tente novamente."); setData((d) => d ?? { week, slots: [] }); } else setData({ week, slots: (data ?? []) as Slot[] });
    })().catch(() => { if (active) setErr("Sem conexão. Tente novamente."); });
    return () => { active = false; };
  }, [week, reload]);

  // Vagas em tempo real; se a conexão ao vivo cair, confere de tempos em tempos.
  useEffect(() => {
    const sb = supabaseBrowser();
    const check = () => { if (document.visibilityState === "visible") setReload((v) => v + 1); };
    const ch = sb.channel("vagas").on("postgres_changes", { event: "UPDATE", schema: "public", table: "agenda_pulse" }, check).subscribe();
    const id = setInterval(check, 45000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); void sb.removeChannel(ch); };
  }, []);

  const slots = data?.week === week ? data.slots : null;
  const open = useMemo(() => {
    const now = nowHHMM();
    return (slots ?? []).filter((s) => !s.closed && s.capacity > 0 && (s.class_date > today || hhmm(s.start_time) > now));
  }, [slots, today]);
  const saturday = (slots ?? []).some((s) => s.class_date === addDays(week, 5));
  const days = Array.from({ length: saturday ? 6 : 5 }, (_, i) => addDays(week, i));
  const closed = (slots ?? []).find((s) => s.class_date === day)?.closed;
  const daySlots = open.filter((s) => s.class_date === day);
  const picked = daySlots.find((s) => hhmm(s.start_time) === time);
  const stillFree = !!picked && picked.booked < picked.capacity && !picked.mine;

  const pick = (d: string) => { setDay(d); setTime(null); setErr(null); setNote(null); key.current = null; };
  const choose = (t: string) => {
    if (time !== t) key.current = null;
    setTime(t); setErr(null); setNote(null);
    setTimeout(() => confirmRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
  };
  const confirm = async () => {
    if (!time || state === "saving") return;
    setState("saving"); setErr(null);
    key.current ??= crypto.randomUUID();
    const sb = supabaseBrowser();
    const { data: id, error } = mode.kind === "remarcar" ? await sb.rpc("reschedule_booking", { p_id: mode.id, p_date: day, p_time: time })
      : await sb.rpc(mode.kind === "reposicao" ? "book_makeup" : "book_class", { p_date: day, p_time: time, p_client: null, p_key: key.current });
    if (error) { setErr(friendlyError(error.message)); setState("idle"); refresh(); return; }
    if (mode.kind !== "remarcar") { const { data: b } = await sb.from("bookings").select("is_makeup").eq("id", id).maybeSingle(); setUsedCredit(!!b?.is_makeup); }
    setState("done"); router.refresh();
    scrollToTop("smooth");
  };
  const wait = async (s: Slot) => {
    setErr(null); setNote(null);
    const { data: on, error } = await supabaseBrowser().rpc("toggle_waitlist", { p_date: s.class_date, p_time: s.start_time });
    if (error) setErr(friendlyError(error.message)); else setNote(on ? `Pronto. Avisamos você se abrir vaga às ${hhmm(s.start_time)}.` : "Você saiu da lista de espera.");
    refresh();
  };

  if (state === "done" && time) {
    const stamp = (t: string) => `${day.replace(/-/g, "")}T${t.replace(":", "").slice(0, 4)}00`;
    const gcal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Pilates · " + studio)}&dates=${stamp(time)}/${stamp(endTime(time, minutes))}&ctz=America/Sao_Paulo`;
    return (
      <section className="card-hero text-center" role="status">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-[#d3ab58] to-[#f3e0ad] text-[#2a2008]"><Check size={30} aria-hidden /></span>
        <h2 className="mt-4 font-serif text-3xl">{mode.kind === "remarcar" ? "Aula remarcada" : usedCredit ? "Reposição agendada" : "Aula agendada"}</h2>
        <p className="mt-5 font-serif text-6xl leading-none">{time}</p>
        <p className="mt-2 text-lg">{longDate(day)}</p>
        {usedCredit && <p className="mt-2 text-sm text-white/80">Usamos uma das suas reposições.</p>}
        <div className="mt-6 grid gap-2"><Link href="/aluno" className="btn-gold w-full">Voltar ao início</Link><a href={gcal} target="_blank" rel="noreferrer" className="btn w-full text-white">Adicionar ao meu calendário</a></div>
      </section>
    );
  }
  const saving = state === "saving", prev = addDays(week, -7), nextWeek = addDays(week, 7);
  return (
    <div className="space-y-6">
      <section aria-label="Dia">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-2xl first-letter:uppercase">{monthYear(day)}</h2>
          <div className="flex gap-1.5">
            <button aria-label="Semana anterior" className="btn-soft size-11 px-0" disabled={saving || addDays(prev, 4) < today} onClick={() => pick(prev < today ? firstDay(today) : prev)}><ChevronLeft size={19} /></button>
            <button aria-label="Próxima semana" className="btn-soft size-11 px-0" disabled={saving || nextWeek > lastDay} onClick={() => pick(nextWeek)}><ChevronRight size={19} /></button>
          </div>
        </div>
        <div className={`grid gap-2 ${saturday ? "grid-cols-6" : "grid-cols-5"}`} role="group">
          {days.map((d) => {
            const sel = d === day, off = d < today || d > lastDay;
            const isClosed = (slots ?? []).some((s) => s.class_date === d && s.closed), free = open.some((s) => s.class_date === d && s.booked < s.capacity && !s.mine), mine = open.some((s) => s.class_date === d && s.mine);
            return (
              <button key={d} aria-pressed={sel} aria-label={`${longDate(d)}${isClosed ? ", estúdio fechado" : slots && !free ? ", sem vagas" : ""}`} disabled={off || saving} onClick={() => pick(d)}
                className={`flex min-h-[5.25rem] flex-col items-center justify-center rounded-2xl border transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-35 ${sel ? "border-transparent bg-gradient-to-b from-[#3d72b0] to-[#1b3d69] text-white shadow-lg" : "border-line bg-card"}`}>
                <span className={`text-xs capitalize ${sel ? "text-white/80" : "text-muted"}`}>{weekdayShort(d)}</span>
                <span className="font-serif text-2xl leading-tight">{dayNum(d)}</span>
                <span className="mt-1 h-3.5 text-[.68rem] leading-none">{isClosed ? <span className={sel ? "text-white/80" : "text-muted"}>Fechado</span> : mine ? <span className={sel ? "text-[#f3dfae]" : "text-accent"}>Sua aula</span> : free && !off ? <span className={`mt-0.5 block size-1.5 rounded-full ${sel ? "bg-[#f3dfae]" : "bg-gold"}`} /> : null}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label="Horário" aria-busy={slots === null}>
        <p className="mb-3 text-muted">{longDate(day)}</p>
        {slots === null ? (
          err ? <button className="btn-soft w-full" onClick={() => { setErr(null); refresh(); }}><RefreshCw size={18} aria-hidden /> Tentar novamente</button> : <div className="grid grid-cols-3 gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="sz-skel h-[4.5rem]" />)}</div>
        ) : closed ? (
          <div className="card text-center"><p className="font-serif text-2xl">Estúdio fechado</p><p className="mt-1 text-muted">{closed}</p><Link href="/aluno/estudio#calendario" className="btn-soft mt-4">Ver calendário do ano</Link></div>
        ) : daySlots.length === 0 ? (
          <p className="card text-center text-muted">{day === today ? "Os horários de hoje já passaram." : "Não há aulas neste dia."}</p>
        ) : (
          <div className="space-y-5">
            {PERIODS.map(([label, test]) => {
              const list = daySlots.filter((s) => test(Number(s.start_time.slice(0, 2))));
              return list.length > 0 && (
                <div key={label}>
                  <h3 className="eyebrow mb-2">{label}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {list.map((s) => {
                      const t = hhmm(s.start_time), free = s.capacity - s.booked, sel = time === t;
                      if (free <= 0 && !s.mine) return (
                        <button key={t} disabled={saving} onClick={() => wait(s)} aria-pressed={s.waiting} aria-label={`${t}, lotado. ${s.waiting ? "Sair da lista de espera" : "Avisar se abrir vaga"}`}
                          className={`min-h-[4.5rem] rounded-2xl border px-2 text-center transition ${s.waiting ? "border-gold/60 bg-gold-soft" : "border-dashed border-line bg-transparent"}`}>
                          <span className="block font-serif text-2xl leading-tight text-muted">{t}</span>
                          <span className="flex items-center justify-center gap-1 text-xs text-accent">{s.waiting ? <><Check size={12} aria-hidden /> Na espera</> : <><BellRing size={12} aria-hidden /> Avise-me</>}</span>
                        </button>
                      );
                      return (
                        <button key={t} aria-pressed={sel} disabled={s.mine || saving} onClick={() => choose(t)}
                          className={`min-h-[4.5rem] rounded-2xl border px-2 text-center transition duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${s.mine ? "border-gold/50 bg-gold-soft" : sel ? "border-brand bg-brand-soft ring-2 ring-brand" : "border-line bg-card shadow-sm active:scale-[.97]"}`}>
                          <span className="block font-serif text-2xl leading-tight">{t}</span>
                          <span className={`block text-xs ${s.mine ? "text-accent" : "text-muted"}`}>{s.mine ? "Sua aula" : s.kind === "individual" ? "Individual" : `${free} ${free === 1 ? "vaga" : "vagas"}`}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      {note && <p role="status" className="rounded-2xl bg-gold-soft px-4 py-3 text-sm text-accent">{note}</p>}
      {err && slots !== null && <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{err}</p>}
      <div ref={confirmRef} className="scroll-mb-28">
        {time && (
          <div className="card space-y-4 ring-1 ring-gold/50">
            {mode.kind === "remarcar" && <p className="text-sm text-muted">De {longDate(mode.date).toLowerCase()} às {hhmm(mode.time)} para</p>}
            <div className="flex items-end justify-between gap-3"><div><p className="font-serif text-4xl leading-none">{time}</p><p className="mt-1.5 text-muted">{longDate(day)}, até {endTime(time, minutes)}</p></div></div>
            {!stillFree && slots !== null && !saving && <p role="alert" className="text-sm text-danger">Esse horário acabou de lotar. Escolha outro.</p>}
            <button className="btn-primary h-14 w-full text-base" disabled={!stillFree || saving} onClick={confirm}>{saving ? "Confirmando…" : mode.kind === "remarcar" ? "Remarcar aula" : mode.kind === "reposicao" ? "Agendar reposição" : "Confirmar aula"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
