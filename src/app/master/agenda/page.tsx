import Link from "next/link";
import { CalendarX2, ChevronLeft, ChevronRight, HeartHandshake } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, addDays, mondayOf, longDate, weekdayShort, dayNum, hhmm, monthYear, firstName, shortDate } from "@/lib/format";
import { bookingStatus, isCanceled, serviceColor, STATUS_BG, STATUS_LEGEND, CLOSURE_KINDS, WEEKDAYS, type Booking, type Closure } from "@/lib/studio";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { risksByClient } from "@/lib/risk";
import { checkinsOn } from "@/lib/checkin";
import { SlotCard } from "./slot-card";
import { ClosedSlots } from "./closed-slots";
import { SessionForm } from "./session-form";

const isoWeekday = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay() || 7;
type Avail = { class_date: string; start_time: string; capacity: number; booked: number; kind: string; closed: string | null; open: boolean };
type Row = Booking & { client_id: string; clients: { full_name: string | null; email: string; phone: string | null; photo_path: string | null } | null };
type Session = { id: string; service_name: string; color: string; class_date: string; start_time: string; status: string; client_id: string; clients: { full_name: string | null; email: string } | null };

const SELECT = "id, client_id, class_date, start_time, status, is_makeup, cancel_kind, schedule_id, original_date, original_time, clients(full_name, email, phone, photo_path)";
const nameOf = (c: { full_name: string | null; email: string } | null) => c?.full_name || c?.email || "Aluno";
const shortName = (c: { full_name: string | null; email: string } | null) => {
  const p = (c?.full_name ?? "").trim().split(/\s+/).filter(Boolean);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : firstName(c?.full_name) || c?.email.split("@")[0] || "Aluno";
};

export default async function Agenda({ searchParams }: { searchParams: Promise<{ d?: string; v?: string }> }) {
  const { sb } = await requireRole("master");
  const sp = await searchParams;
  const today = todayISO();
  const d = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) && !Number.isNaN(Date.parse(sp.d)) ? sp.d : today;
  const view = sp.v === "semana" ? "semana" : sp.v === "mes" ? "mes" : "dia";

  const mon = mondayOf(d);
  const first = d.slice(0, 8) + "01";
  const nm = new Date(first + "T12:00:00Z"); nm.setUTCMonth(nm.getUTCMonth() + 1);
  const nextMonth = nm.toISOString().slice(0, 10), last = addDays(nextMonth, -1), prevMonth = addDays(first, -1).slice(0, 8) + "01";
  const [from, to] = view === "dia" ? [d, d] : view === "semana" ? [mon, addDays(mon, 5)] : [first, last];
  const [{ data: av }, { data: bk }, { data: cl }, { data: ses }] = await Promise.all([
    sb.rpc("availability", { p_from: from, p_to: to }),
    sb.from("bookings").select(SELECT).gte("class_date", from).lte("class_date", to).order("start_time").order("created_at").limit(3000),
    sb.from("studio_closures").select("*").lte("starts_on", to).gte("ends_on", from).order("starts_on"),
    sb.from("service_requests").select("id, service_name, color, class_date, start_time, status, client_id, clients(full_name, email)").in("status", ["confirmado", "concluido"]).gte("class_date", from).lte("class_date", to).order("start_time"),
  ]);
  const avail = (av ?? []) as Avail[], books = (bk ?? []) as unknown as Row[], closures = (cl ?? []) as Closure[], sessions = (ses ?? []) as unknown as Session[];
  const closureOn = (x: string) => closures.filter((c) => c.starts_on <= x && c.ends_on >= x).sort((a, b) => Number(b.blocks) - Number(a.blocks))[0];

  const nav = view === "dia" ? { prev: addDays(d, -1), next: addDays(d, 1), label: longDate(d), names: ["Dia anterior", "Próximo dia"] }
    : view === "semana" ? { prev: addDays(mon, -7), next: addDays(mon, 7), label: `${shortDate(mon).slice(0, 5)} a ${shortDate(addDays(mon, 4)).slice(0, 5)}`, names: ["Semana anterior", "Próxima semana"] }
    : { prev: prevMonth, next: nextMonth, label: monthYear(first).replace(/^./, (x) => x.toUpperCase()), names: ["Mês anterior", "Próximo mês"] };
  const currentPeriod = today >= from && today <= to;

  const head = (
    <>
      <PageHeader title="Agenda" eyebrow={currentPeriod && view === "dia" ? "Hoje" : undefined} />
      <nav aria-label="Visualização" className="seg">
        {[["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]].map(([k, l]) => (
          <Link key={k} aria-current={view === k ? "true" : undefined} aria-selected={view === k} role="tab" href={`/master/agenda?v=${k}&d=${d}`} className="seg-item">{l}</Link>
        ))}
      </nav>
      <div className="flex items-center justify-between gap-2">
        <Link aria-label={nav.names[0]} href={`/master/agenda?v=${view}&d=${nav.prev}`} className="btn-soft size-12 px-0"><ChevronLeft size={20} /></Link>
        <div className="min-w-0 text-center">
          <p className="font-serif text-2xl leading-tight">{nav.label}</p>
          {!currentPeriod && <Link href={`/master/agenda?v=${view}`} className="inline-flex min-h-9 items-center text-sm font-medium text-brand">Voltar para hoje</Link>}
        </div>
        <Link aria-label={nav.names[1]} href={`/master/agenda?v=${view}&d=${nav.next}`} className="btn-soft size-12 px-0"><ChevronRight size={20} /></Link>
      </div>
    </>
  );
  const legend = (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label="Legenda das cores">
      {STATUS_LEGEND.map((s) => <li key={s.label} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${STATUS_BG[s.tone]}`} aria-hidden />{s.label}</li>)}
    </ul>
  );

  if (view === "dia") {
    const [{ data: clients }, { data: ovs }, { data: moved }, { data: services }, { data: wait }] = await Promise.all([
      sb.from("clients").select("id, full_name, email").in("status", ["convidado", "experimental", "ativo"]).order("full_name"),
      sb.from("slot_overrides").select("start_time, blocked, capacity, kind, reason, open").eq("class_date", d),
      sb.from("bookings").select("id, class_date, start_time, original_time, clients(full_name, email)").eq("original_date", d).neq("class_date", d),
      sb.from("studio_services").select("id, name").eq("active", true).eq("kind", "servico").eq("bookable", true).order("sort"),
      sb.from("waitlist").select("start_time, clients(full_name, email)").eq("class_date", d).order("created_at"),
    ]);
    const [risks, checkins] = await Promise.all([risksByClient(sb, books.map((b) => b.client_id)), checkinsOn(sb, d)]);
    const people = (clients ?? []).map((c) => ({ id: c.id as string, name: (c.full_name || c.email) as string }));
    const closure = closureOn(d);
    const slots = avail.map((a) => hhmm(a.start_time));
    // Fechados e sem ninguém ficam juntos em uma linha; com alunos, continuam na lista.
    const shut = avail.filter((a) => !a.open && a.capacity > 0 && !books.some((b) => b.start_time === a.start_time));
    const orphan = books.filter((b) => !slots.includes(hhmm(b.start_time)) && !isCanceled(b.status));
    const active = books.filter((b) => !isCanceled(b.status)).length;
    return (
      <div className="space-y-5">
        {head}
        {closure && (
          <Link href="/master/calendario" className={`card flex items-center gap-3.5 ${closure.blocks ? "border-gold/50 bg-gold-soft" : ""}`}>
            <CalendarX2 className="shrink-0 text-accent" aria-hidden />
            <span className="flex-1"><span className="block font-medium">{closure.title}</span><span className="block text-sm text-muted">{closure.blocks ? "Estúdio fechado. Agendamentos bloqueados." : "Ainda sem definição. Toque para fechar o estúdio nesta data."}</span></span>
          </Link>
        )}
        {avail.length === 0 && orphan.length === 0 ? (
          <EmptyState icon={<CalendarX2 />} title="Sem aulas neste dia">O estúdio atende de segunda a sexta. Os horários ficam em Gestão.</EmptyState>
        ) : (
          <>
            {avail.length > 0 && !closure?.blocks && <div className="flex items-center justify-between gap-3 text-sm text-muted"><span>{active} {active === 1 ? "aluno agendado" : "alunos agendados"}</span></div>}
            {!closure?.blocks && legend}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start">
              {(closure?.blocks ? avail.filter((a) => books.some((b) => b.start_time === a.start_time)) : avail.filter((a) => !shut.includes(a))).map((a) => {
                const t = hhmm(a.start_time);
                const ov = (ovs ?? []).find((o) => o.start_time && hhmm(o.start_time) === t);
                return <SlotCard key={d + t} date={d} time={t} capacity={a.capacity} booked={a.booked} kind={a.kind} closed={!!closure?.blocks} open={a.open} weekday={WEEKDAYS[isoWeekday(d)]}
                  bookings={books.filter((b) => hhmm(b.start_time) === t).map((b) => ({ id: b.id, clientId: b.client_id, photo: b.clients?.photo_path ?? null, risks: risks[b.client_id] ?? [], checkin: checkins[b.id] ?? null, name: nameOf(b.clients), phone: b.clients?.phone ?? null, status: b.status, is_makeup: b.is_makeup, cancel_kind: b.cancel_kind, fixed: !!b.schedule_id, from: b.original_date ? `${shortDate(b.original_date).slice(0, 5)} às ${hhmm(b.original_time!)}` : null }))}
                  clients={people} blocked={!!ov?.blocked} reason={ov?.reason ?? null} custom={!!ov && !ov.blocked && (ov.capacity != null || ov.kind != null)} past={d < today}
                  waiting={(wait ?? []).filter((w) => hhmm(w.start_time) === t).map((w) => nameOf(w.clients as unknown as { full_name: string | null; email: string }))} />;
              })}
            </div>
            {!closure?.blocks && d >= today && shut.length > 0 && <ClosedSlots key={d} date={d} weekday={WEEKDAYS[isoWeekday(d)]} times={shut.map((a) => hhmm(a.start_time))} />}
            {orphan.length > 0 && (
              <section>
                <SectionTitle>Fora da grade</SectionTitle>
                <ul className="card divide-y divide-line p-0">{orphan.map((b) => <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3"><Link className="font-medium" href={`/master/alunos/${b.client_id}`}>{nameOf(b.clients)}</Link><span className="text-sm text-muted">{hhmm(b.start_time)}</span></li>)}</ul>
              </section>
            )}
          </>
        )}
        {(moved ?? []).length > 0 && (
          <section>
            <SectionTitle>Saíram deste dia</SectionTitle>
            <ul className="card divide-y divide-line p-0">
              {(moved ?? []).map((b) => (
                <li key={b.id}><Link href={`/master/agenda?d=${b.class_date}`} className="flex min-h-14 items-center justify-between gap-3 px-5 py-3">
                  <span className="font-medium">{nameOf(b.clients as unknown as { full_name: string | null; email: string })}</span>
                  <span className="text-right text-sm text-muted">{hhmm(b.original_time)} para {shortDate(b.class_date).slice(0, 5)} às {hhmm(b.start_time)}</span>
                </Link></li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <SectionTitle icon={<HeartHandshake />}>Sessões individuais</SectionTitle>
          <div className="card space-y-4">
            {sessions.length > 0 && (
              <ul className="divide-y divide-line">
                {sessions.map((s) => (
                  <li key={s.id} className="flex items-center gap-3.5 py-3 first:pt-0">
                    <span className={`h-10 w-1 rounded-full ${serviceColor(s.color).bg}`} aria-hidden /><span className="w-16 font-serif text-2xl">{hhmm(s.start_time)}</span>
                    <Link href={`/master/alunos/${s.client_id}`} className="min-w-0 flex-1"><span className="block truncate font-medium">{nameOf(s.clients)}</span><span className={`block text-sm ${serviceColor(s.color).text}`}>{s.service_name}</span></Link>
                    <Link href="/master/servicos" className="inline-flex min-h-11 items-center text-sm font-medium text-brand">Abrir</Link>
                  </li>
                ))}
              </ul>
            )}
            <SessionForm key={d} date={d} clients={people} services={(services ?? []) as { id: string; name: string }[]} empty={sessions.length === 0} />
          </div>
        </section>
      </div>
    );
  }

  if (view === "semana") {
    const hasSat = avail.some((a) => a.class_date === addDays(mon, 5) && (a.capacity > 0 || a.booked > 0));
    const days = Array.from({ length: hasSat ? 6 : 5 }, (_, i) => addDays(mon, i));
    const times = [...new Set([...avail.filter((a) => a.open || a.booked > 0).map((a) => hhmm(a.start_time)), ...sessions.map((s) => hhmm(s.start_time))])].sort();
    return (
      <div className="space-y-5">
        {head}{legend}
        <div className="-mx-5 overflow-x-auto px-5 pb-3 md:mx-0 md:px-0" tabIndex={0} role="region" aria-label="Grade da semana, role para os lados">
          <table className="w-full min-w-[43rem] table-fixed border-separate border-spacing-1.5 text-sm">
            <thead><tr>
              <th className="sticky left-0 z-10 w-14 bg-bg"><span className="sr-only">Horário</span></th>
              {days.map((x) => { const c = closureOn(x); return (
                <th key={x} className="font-medium"><Link href={`/master/agenda?d=${x}`} className={`flex flex-col items-center rounded-2xl py-2 ${x === today ? "bg-brand-deep text-white" : "text-muted"}`}>
                  <span className="text-xs capitalize">{weekdayShort(x)}</span><span className="font-serif text-2xl leading-none">{dayNum(x)}</span>
                  {c && <span className={`mt-1 line-clamp-1 px-1 text-[.68rem] font-normal ${x === today ? "" : "text-accent"}`}>{c.title}</span>}
                </Link></th>); })}
            </tr></thead>
            <tbody>
              {times.map((t) => (
                <tr key={t}>
                  <th scope="row" className="sticky left-0 z-10 bg-bg pt-2 text-left align-top font-serif text-lg font-medium">{t}</th>
                  {days.map((x) => {
                    const a = avail.find((v) => v.class_date === x && hhmm(v.start_time) === t);
                    const list = books.filter((b) => b.class_date === x && hhmm(b.start_time) === t && (!isCanceled(b.status) || b.cancel_kind === "aviso" || b.status === "cancelado_tarde"));
                    const ss = sessions.filter((s) => s.class_date === x && hhmm(s.start_time) === t);
                    const shut = !a || a.capacity === 0 || !a.open;
                    return (
                      <td key={x} className={`h-16 rounded-2xl p-0 align-top ${shut && !list.length && !ss.length ? "bg-line/35" : "border border-line bg-card"}`}>
                        <Link href={`/master/agenda?d=${x}`} className="block min-h-16 space-y-1 p-1.5" aria-label={`${longDate(x)}, ${t}: ${list.length ? list.map((b) => `${nameOf(b.clients)}, ${bookingStatus(b).label}`).join("; ") : shut ? "sem aula" : "livre"}`}>
                          {list.map((b) => { const s = bookingStatus(b); return (
                            <span key={b.id} className={`flex items-center gap-1.5 text-xs leading-tight ${isCanceled(b.status) ? "text-muted line-through" : ""}`}><span className={`size-2 shrink-0 rounded-full ${STATUS_BG[s.tone]}`} aria-hidden /><span className="truncate">{shortName(b.clients)}</span></span>); })}
                          {ss.map((s) => <span key={s.id} className={`block truncate rounded-md px-1 text-xs ${serviceColor(s.color).soft} ${serviceColor(s.color).text}`}>{shortName(s.clients)}</span>)}
                          {!shut && <span className="block text-[.68rem] text-muted">{a.booked}/{a.capacity}{a.kind === "individual" ? " individual" : ""}</span>}
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const cells: string[] = []; for (let x = mondayOf(first); x <= last; x = addDays(x, 1)) cells.push(x);
  const sel = d;
  const selBooks = books.filter((b) => b.class_date === sel && !isCanceled(b.status));
  const selTimes = [...new Set(selBooks.map((b) => hhmm(b.start_time)))];
  return (
    <div className="space-y-5">
      {head}
      <div>
        <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-xs text-muted">{["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => <span key={w}>{w}</span>)}</div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((x) => {
            if (x < first) return <span key={x} />;
            const slots = avail.filter((a) => a.class_date === x), list = books.filter((b) => b.class_date === x && !isCanceled(b.status));
            const cap = slots.reduce((n, a) => n + (a.open ? a.capacity : a.booked), 0), c = closureOn(x);
            return (
              <Link key={x} href={`/master/agenda?v=mes&d=${x}`} scroll={false} aria-current={x === sel ? "date" : undefined} aria-label={`${longDate(x)}: ${c?.blocks ? c.title : `${list.length} alunos`}`}
                className={`flex min-h-16 flex-col rounded-2xl border p-1.5 transition lg:min-h-28 ${x === sel ? "border-brand ring-2 ring-brand/25" : "border-line/80"} ${c?.blocks ? "bg-gold-soft" : cap || list.length ? "bg-card" : "bg-line/30"}`}>
                <span className={`grid size-7 place-items-center rounded-full text-sm font-medium ${x === today ? "bg-brand-deep text-white" : ""}`}>{dayNum(x)}</span>
                {c && <span className="mt-0.5 line-clamp-2 text-[.62rem] leading-tight text-accent">{c.title}</span>}
                {list.length > 0 && <span className="mt-auto text-xs text-muted lg:hidden">{list.length}<span className="sr-only"> alunos</span></span>}
                <span className="mt-1 hidden space-y-0.5 lg:block">
                  {list.slice(0, 3).map((b) => <span key={b.id} className="flex items-center gap-1 text-xs"><span className={`size-1.5 shrink-0 rounded-full ${STATUS_BG[bookingStatus(b).tone]}`} aria-hidden /><span className="truncate">{hhmm(b.start_time)} {shortName(b.clients)}</span></span>)}
                  {list.length > 3 && <span className="block text-xs text-muted">mais {list.length - 3}</span>}
                </span>
                {cap > 0 && <span className="mt-1 block h-1 overflow-hidden rounded-full bg-line lg:mt-auto" aria-hidden><span className="block h-1 rounded-full bg-brand" style={{ width: `${Math.min(100, (list.length / cap) * 100)}%` }} /></span>}
              </Link>
            );
          })}
        </div>
      </div>
      <section>
        <SectionTitle action={<Link href={`/master/agenda?d=${sel}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand">Abrir o dia</Link>}>{longDate(sel)}</SectionTitle>
        {closureOn(sel)?.blocks ? <p className="card">{closureOn(sel)!.title}. <Pill tone={CLOSURE_KINDS[closureOn(sel)!.kind].tone}>Estúdio fechado</Pill></p>
          : selTimes.length === 0 ? <p className="card text-muted">Nenhum aluno agendado.</p> : (
          <ul className="card divide-y divide-line p-0">
            {selTimes.map((t) => (
              <li key={t} className="flex gap-4 px-5 py-3.5"><span className="w-16 shrink-0 font-serif text-2xl leading-tight">{t}</span>
                <span className="flex flex-wrap gap-1.5 self-center">{selBooks.filter((b) => hhmm(b.start_time) === t).map((b) => <Pill key={b.id} tone={bookingStatus(b).tone}>{nameOf(b.clients)}</Pill>)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
