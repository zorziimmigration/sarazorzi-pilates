"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Check, X, Lock, UserPlus, SlidersHorizontal, ChevronDown, MessageCircle, Repeat, ShieldAlert, HeartPulse, Clock } from "lucide-react";
import { waLink, absenceText } from "@/lib/wa";
import { todayISO } from "@/lib/format";
import { bookingStatus, isCanceled, STATUS_BG } from "@/lib/studio";
import { capital, checkinText, strongPain, type Checkin } from "@/lib/checkin";
import { SlotToggle } from "./closed-slots";
import { Avatar, Pill, SeatDots } from "@/components/ui";
import { bookFor, bookWeeklyFor, setAttendance, cancelWith, restoreBooking, rescheduleFor, blockSlot, unblockSlot, setSlotOptions } from "../actions";

type Bk = { id: string; clientId: string; photo: string | null; risks: string[]; checkin: Checkin | null; status: string; name: string; phone: string | null; is_makeup?: boolean | null; cancel_kind?: string | null; fixed: boolean; from: string | null };
type Res = { error?: string; message?: string };

export function SlotCard({ date, time, capacity, booked, kind, bookings, clients, blocked, reason, custom, past, closed, waiting, open: slotOpen, weekday }: {
  date: string; time: string; capacity: number; booked: number; kind: string; bookings: Bk[]; clients: { id: string; name: string }[];
  blocked: boolean; reason: string | null; custom: boolean; past: boolean; closed: boolean; waiting: string[]; open: boolean; weekday: string;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [panel, setPanel] = useState<"add" | "options" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const series = useRef<{ payload: string; id: string } | null>(null);
  const run = (fn: () => Promise<Res>, done?: () => void) => start(async () => {
    setErr(null); setMsg(null);
    try { const r = await fn(); if (r.error) setErr(r.error); else { if (r.message) setMsg(r.message); done?.(); } } catch { setErr("Sem conexão. Tente novamente."); }
  });
  const active = bookings.filter((b) => !isCanceled(b.status));
  const canceled = bookings.filter((b) => isCanceled(b.status));
  const free = Math.max(0, capacity - booked);
  const status = closed ? "Fechado" : blocked ? "Aulas canceladas" : !slotOpen ? "Fechado para novos agendamentos" : free === 0 ? "Lotado" : free === 1 ? "1 vaga" : `${free} vagas`;
  const close = () => { setOpen(null); setMoving(null); };

  return (
    <article className={`card p-0 ${blocked || closed ? "bg-card/70" : ""}`} aria-label={`${time}, ${status}`} aria-busy={pending}>
      <header className={`flex items-center gap-3 px-5 ${bookings.length ? "py-3.5" : "py-2"} lg:py-3.5`}>
        <h3 className="w-[4.2rem] font-serif text-3xl leading-none">{time}</h3>
        <div className="min-w-0 flex-1">
          {blocked || closed ? <p className="flex items-center gap-1.5 text-sm text-muted"><Lock size={14} aria-hidden />{status}{reason && ` · ${reason}`}</p>
            : <><SeatDots booked={booked} capacity={capacity} /><p className="mt-1 flex items-center gap-1 text-xs text-muted">{!slotOpen && <Lock size={12} aria-hidden />}{status}{kind === "individual" && " · aula individual"}</p></>}
        </div>
        {!closed && !blocked && (slotOpen || past) && free > 0 && <button aria-label={`Agendar aluno às ${time}`} aria-expanded={panel === "add"} className="btn-soft size-11 px-0" onClick={() => setPanel(panel === "add" ? null : "add")}><UserPlus size={18} /></button>}
        {!closed && <button aria-label={`Opções do horário das ${time}`} aria-expanded={panel === "options"} className="btn size-11 px-0 text-muted" onClick={() => setPanel(panel === "options" ? null : "options")}><SlidersHorizontal size={18} /></button>}
      </header>

      {panel === "options" && (
        <div className="space-y-4 border-t border-line bg-bg/60 px-5 py-4">
          {blocked ? <button className="btn-primary w-full" disabled={pending} onClick={() => run(() => unblockSlot(date, time), () => setPanel(null))}>Reabrir e devolver as aulas</button> : (
            <>
              {!past && <SlotToggle date={date} time={time} open={slotOpen} weekday={weekday} onDone={() => setPanel(null)} />}
              {!past && <hr className="border-line" />}
              <fieldset className="min-w-0" disabled={pending}>
                <legend className="label">Vagas nesta data</legend>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((n) => <button key={n} aria-pressed={kind !== "individual" && capacity === n} className={`btn min-w-0 flex-1 border px-0 ${kind !== "individual" && capacity === n ? "border-brand bg-brand text-white" : "border-line bg-card"}`} onClick={() => run(() => setSlotOptions(date, time, n, "grupo"))}>{n}</button>)}
                  <button aria-pressed={kind === "individual"} className={`btn flex-[2] border px-2 ${kind === "individual" ? "border-brand bg-brand text-white" : "border-line bg-card"}`} onClick={() => run(() => setSlotOptions(date, time, null, "individual"))}>Individual</button>
                </div>
                {custom && <button className="btn mt-1 w-full text-sm text-muted" onClick={() => run(() => setSlotOptions(date, time, null, null))}>Voltar ao padrão da semana</button>}
              </fieldset>
              {!past && booked > 0 && (
                <form className="space-y-3 border-t border-line pt-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => blockSlot(date, time, String(f.get("reason") ?? ""), f.get("credit") === "on"), () => setPanel(null)); }}>
                  <div><label className="label" htmlFor={`r-${time}`}>Cancelar as aulas deste horário</label><input id={`r-${time}`} name="reason" maxLength={200} className="input" placeholder="Motivo, só você vê. Ex.: compromisso" /></div>
                  <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="credit" defaultChecked className="size-5 accent-brand" /> Dar reposição aos {booked} {booked === 1 ? "aluno agendado" : "alunos agendados"}</label>
                  <button className="btn-soft w-full" disabled={pending}><Lock size={16} aria-hidden /> Cancelar e avisar os alunos</button>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {panel === "add" && free > 0 && (
        <form className="space-y-3 border-t border-line bg-bg/60 px-5 py-4" onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const id = String(form.get("c") ?? ""), how = String(form.get("how") ?? "1");
          if (!id || pending) return;
          const payload = JSON.stringify([id, date, time, how]);
          if (series.current?.payload !== payload) series.current = { payload, id: crypto.randomUUID() };
          const token = series.current.id, weeks = Number(how);
          run(() => (how === "reposicao" ? bookFor(id, date, time, true) : weeks === 1 ? bookFor(id, date, time) : bookWeeklyFor(id, date, time, weeks, token)), () => { setPanel(null); series.current = null; });
        }}>
          <div><label className="label" htmlFor={`c-${time}`}>Aluno</label>
            <select id={`c-${time}`} name="c" className="input" defaultValue="" required disabled={pending}><option value="" disabled>Escolha o aluno…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label" htmlFor={`h-${time}`}>Tipo</label>
            <select id={`h-${time}`} name="how" className="input" defaultValue="1" disabled={pending}>
              <option value="1">Aula avulsa nesta data</option><option value="reposicao">Reposição</option>
              {!past && Array.from({ length: 11 }, (_, i) => i + 2).map((n) => <option key={n} value={n}>Repetir por {n} semanas</option>)}
            </select></div>
          <p className="text-xs text-muted">Horário fixo sem data para acabar fica na página do aluno, em Horários.</p>
          <button className="btn-primary w-full" disabled={pending}>{pending ? "Agendando…" : "Agendar"}</button>
        </form>
      )}

      {active.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {active.map((b) => {
            const s = bookingStatus(b), isOpen = open === b.id, future = b.status === "agendado" || b.status === "confirmado";
            return (
              <li key={b.id} className="relative">
                <span className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${STATUS_BG[s.tone]}`} aria-hidden />
                <div className="flex items-center gap-2 py-2.5 pl-4 pr-3">
                  <button className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={isOpen} onClick={() => { if (isOpen) close(); else { setOpen(b.id); setMoving(null); } }}>
                    <Avatar name={b.name} photo={b.photo} size="sm" />
                    <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-medium leading-tight"><span className="line-clamp-2">{b.name}</span>{b.fixed && <Repeat size={13} className="shrink-0 text-muted" aria-label="Horário fixo" />}</span>{s.tone === "futura" ? <span className="sr-only">{s.label}</span> : <span className="mt-1 block"><Pill tone={s.tone}>{s.label}</Pill></span>}</span>
                    <ChevronDown size={16} className={`hidden shrink-0 text-muted/60 transition sm:block ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                  <button aria-label={`Presente: ${b.name}`} aria-pressed={b.status === "presente"} disabled={pending} className={`btn size-11 px-0 ${b.status === "presente" ? "bg-st-presenca text-white" : "border border-line text-st-presenca"}`} onClick={() => run(() => setAttendance(b.id, b.status === "presente" ? "agendado" : "presente"))}><Check size={18} /></button>
                  <button aria-label={`Falta sem aviso: ${b.name}`} aria-pressed={b.status === "falta"} disabled={pending} className={`btn size-11 px-0 ${b.status === "falta" ? "bg-st-falta text-white" : "border border-line text-st-falta"}`} onClick={() => run(() => setAttendance(b.id, b.status === "falta" ? "agendado" : "falta"))}><X size={18} /></button>
                </div>
                {b.status === "falta" && <a href={waLink(b.phone, absenceText(b.name, date, todayISO()))} target="_blank" rel="noopener noreferrer" className="mb-3 ml-[3.9rem] inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#1f7a45] px-4 text-sm font-medium text-white"><MessageCircle size={15} aria-hidden /> Chamar no WhatsApp</a>}
                {b.checkin && <Link href={`/master/ficha/${b.clientId}`} className={`mx-4 mb-2.5 flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm leading-snug ${strongPain(b.checkin) ? "bg-[#fdf3f1] text-danger" : "bg-gold-soft"}`}><HeartPulse size={17} className={`shrink-0 ${strongPain(b.checkin) ? "" : "text-accent"}`} aria-hidden /><span><span className="sr-only">Como chega hoje: </span>{capital(checkinText(b.checkin))}{b.checkin.note && `. “${b.checkin.note}”`}</span></Link>}
                {b.risks.length > 0 && !past && <Link href={`/master/ficha/${b.clientId}?aba=aluno`} className="mx-4 mb-2.5 flex min-h-11 items-center gap-2 rounded-xl bg-[#fdf3f1] px-3 py-2 text-sm leading-snug text-danger"><ShieldAlert size={17} className="shrink-0" aria-hidden /><span><span className="sr-only">Atenção: </span>{b.risks.join(", ")}</span></Link>}
                {isOpen && (
                  <div className="space-y-3 bg-bg/60 px-5 py-4">
                    {b.from && <p className="text-sm text-muted">Remarcada: a aula original era {b.from}.</p>}
                    {moving === b.id ? (
                      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => rescheduleFor(b.id, String(f.get("date")), String(f.get("time"))), close); }}>
                        <div className="grid grid-cols-2 gap-3">
                          <div><label className="label" htmlFor={`md-${b.id}`}>Nova data</label><input id={`md-${b.id}`} name="date" type="date" min={todayISO()} defaultValue={date} required className="input" /></div>
                          <div><label className="label" htmlFor={`mt-${b.id}`}>Horário</label><select id={`mt-${b.id}`} name="time" className="input" defaultValue={time}>{Array.from({ length: 14 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`).map((t) => <option key={t}>{t}</option>)}</select></div>
                        </div>
                        <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => setMoving(null)}>Voltar</button><button className="btn-primary flex-1" disabled={pending}>Remarcar</button></div>
                      </form>
                    ) : (
                      <div className="grid gap-2">
                        {future && <button className="btn-soft justify-start" onClick={() => setMoving(b.id)}>Remarcar para outro horário</button>}
                        <button className="btn justify-start border border-line bg-card" disabled={pending} onClick={() => run(() => cancelWith(b.id, "aviso"), close)}><span className="size-2.5 rounded-full bg-st-avisada" aria-hidden /> Avisou no prazo{b.is_makeup ? ", devolver reposição" : ", dar reposição"}</button>
                        <button className="btn justify-start border border-line bg-card" disabled={pending} onClick={() => run(() => cancelWith(b.id, "tarde"), close)}><span className="size-2.5 rounded-full bg-st-avisada" aria-hidden /> Avisou fora do prazo, sem reposição</button>
                        <button className="btn justify-start text-danger" disabled={pending} onClick={() => run(() => cancelWith(b.id, "remocao"), close)}>Tirar da agenda, sem falta</button>
                        <Link href={`/master/alunos/${b.clientId}`} className="btn justify-start text-brand">Abrir página do aluno</Link>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {active.length > 1 && active.some((b) => b.status === "agendado" || b.status === "confirmado") && (
        <button className="btn w-full rounded-none border-t border-line text-sm text-brand" disabled={pending} onClick={() => run(async () => { for (const b of active) { if (b.status !== "agendado" && b.status !== "confirmado") continue; const r = await setAttendance(b.id, "presente"); if (r.error) return r; } return {}; })}>Marcar todos presentes</button>
      )}
      {canceled.length > 0 && (
        <ul className="divide-y divide-line border-t border-line">
          {canceled.map((b) => { const s = bookingStatus(b); return (
            <li key={b.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="min-w-0 flex-1 truncate text-sm text-muted">{b.name}</span><Pill tone={s.tone}>{s.label}</Pill>
              {!closed && !blocked && <button className="inline-flex min-h-11 items-center text-sm font-medium text-brand" disabled={pending} onClick={() => run(() => restoreBooking(b.id))}>Desfazer</button>}
            </li>); })}
        </ul>
      )}
      {waiting.length > 0 && <p className="flex gap-2 border-t border-line px-5 py-3 text-sm text-muted"><Clock size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden /><span>Lista de espera: {waiting.join(", ")}</span></p>}
      {(err || msg) && <p role={err ? "alert" : "status"} className={`border-t border-line px-5 py-3 text-sm ${err ? "text-danger" : "text-ok"}`}>{err || msg}</p>}
    </article>
  );
}
