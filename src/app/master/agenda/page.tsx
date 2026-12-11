import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { todayISO, addDays, mondayOf, longDate, weekdayShort, dayNum, hhmm, monthYear } from "@/lib/format";
import { SlotCard } from "./slot-card";

type Avail = { class_date: string; start_time: string; capacity: number; booked: number };

export default async function Agenda({ searchParams }: { searchParams: Promise<{ d?: string; v?: string }> }) {
  const { sb } = await requireRole("master");
  const sp = await searchParams;
  const today = todayISO();
  const d = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  const view = sp.v === "semana" ? "semana" : sp.v === "mes" ? "mes" : "dia";
  const { data: s } = await sb.from("settings").select("class_minutes").single();
  const { data: clients } = await sb.from("clients").select("id, full_name, email").in("status", ["convidado", "experimental", "ativo"]).order("full_name");

  const tabs = (
    <div className="flex gap-2 mb-4" role="tablist">
      {[["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"]].map(([k, l]) => (
        <Link key={k} role="tab" aria-selected={view === k} href={`/master/agenda?v=${k}&d=${d}`}
          className={`px-4 h-10 inline-flex items-center rounded-full text-sm ${view === k ? "bg-brand text-brand-ink" : "bg-card border border-line"}`}>{l}</Link>
      ))}
    </div>
  );

  if (view === "dia") {
    const [{ data: avail }, { data: books }] = await Promise.all([
      sb.rpc("availability", { p_from: d, p_to: d }),
      sb.from("bookings").select("id, start_time, status, clients(full_name, email)").eq("class_date", d).order("created_at"),
    ]);
    const { data: ovs } = await sb.from("slot_overrides").select("start_time, blocked, capacity").eq("class_date", d);
    return (
      <div>
        <h1 className="font-serif text-3xl mb-3">Agenda</h1>
        {tabs}
        <div className="flex items-center justify-between mb-4">
          <Link aria-label="Dia anterior" href={`/master/agenda?d=${addDays(d, -1)}`} className="btn h-10 px-2"><ChevronLeft /></Link>
          <div className="text-center"><p className="font-semibold">{longDate(d)}</p>{d !== today && <Link href="/master/agenda" className="text-sm text-brand">Hoje</Link>}</div>
          <Link aria-label="Próximo dia" href={`/master/agenda?d=${addDays(d, 1)}`} className="btn h-10 px-2"><ChevronRight /></Link>
        </div>
        {(avail ?? []).length === 0 ? <p className="card text-muted">Sem horários configurados para este dia. Ajuste em Ajustes → Horários.</p> : (
          <div className="space-y-3">
            {((avail ?? []) as Avail[]).map((a) => {
              const t = hhmm(a.start_time);
              const list = (books ?? []).filter((b) => hhmm(b.start_time) === t).map((b) => {
                const c = b.clients as unknown as { full_name: string | null; email: string };
                return { id: b.id, status: b.status, name: c?.full_name || c?.email };
              });
              const ov = (ovs ?? []).find((o) => o.start_time && hhmm(o.start_time) === t);
              return <SlotCard key={t} date={d} time={t} capacity={a.capacity} booked={a.booked} bookings={list}
                clients={(clients ?? []).map((c) => ({ id: c.id, name: c.full_name || c.email }))}
                blocked={!!ov?.blocked} overrideCap={ov?.capacity ?? null} past={d < today} />;
            })}
          </div>
        )}
      </div>
    );
  }

  if (view === "semana") {
    const mon = mondayOf(d);
    const { data } = await sb.rpc("availability", { p_from: mon, p_to: addDays(mon, 5) });
    const avail = (data ?? []) as Avail[];
    const times = [...new Set(avail.map((a) => hhmm(a.start_time)))].sort();
    const days = Array.from({ length: 6 }, (_, i) => addDays(mon, i));
    return (
      <div>
        <h1 className="font-serif text-3xl mb-3">Agenda</h1>
        {tabs}
        <div className="flex items-center justify-between mb-4">
          <Link aria-label="Semana anterior" href={`/master/agenda?v=semana&d=${addDays(mon, -7)}`} className="btn h-10 px-2"><ChevronLeft /></Link>
          <p className="font-semibold">Semana de {dayNum(mon)} a {dayNum(addDays(mon, 5))}</p>
          <Link aria-label="Próxima semana" href={`/master/agenda?v=semana&d=${addDays(mon, 7)}`} className="btn h-10 px-2"><ChevronRight /></Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-separate border-spacing-1">
            <thead><tr><th className="sr-only">Horário</th>{days.map((x) => <th key={x} className="font-medium capitalize"><Link href={`/master/agenda?d=${x}`}>{weekdayShort(x)} {dayNum(x)}</Link></th>)}</tr></thead>
            <tbody>
              {times.map((t) => (
                <tr key={t}>
                  <th className="text-muted font-normal pr-1 text-left">{t}</th>
                  {days.map((x) => {
                    const a = avail.find((v) => v.class_date === x && hhmm(v.start_time) === t);
                    if (!a || a.capacity === 0) return <td key={x} className="rounded-lg bg-line/40 text-center text-muted h-10">—</td>;
                    const r = a.booked / a.capacity;
                    const cls = r >= 1 ? "bg-brand text-brand-ink" : r >= 0.5 ? "bg-brand/60 text-brand-ink" : r > 0 ? "bg-brand-soft" : "bg-card border border-line";
                    return <td key={x} className={`rounded-lg text-center h-10 ${cls}`}><Link className="block" href={`/master/agenda?d=${x}`}>{a.booked}/{a.capacity}</Link></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted mt-3">Cores mais escuras indicam maior ocupação. Toque em um dia para ver os alunos.</p>
      </div>
    );
  }

  // mês
  const first = d.slice(0, 8) + "01";
  const next = new Date(first + "T12:00:00Z"); next.setUTCMonth(next.getUTCMonth() + 1);
  const last = addDays(next.toISOString().slice(0, 10), -1);
  const { data } = await sb.rpc("availability", { p_from: first, p_to: last });
  const avail = (data ?? []) as Avail[];
  const start = mondayOf(first);
  const cells: string[] = []; for (let x = start; x <= last; x = addDays(x, 1)) cells.push(x);
  const prevMonth = addDays(first, -1).slice(0, 8) + "01";
  return (
    <div>
      <h1 className="font-serif text-3xl mb-3">Agenda</h1>
      {tabs}
      <div className="flex items-center justify-between mb-4">
        <Link aria-label="Mês anterior" href={`/master/agenda?v=mes&d=${prevMonth}`} className="btn h-10 px-2"><ChevronLeft /></Link>
        <p className="font-semibold capitalize">{monthYear(first)}</p>
        <Link aria-label="Próximo mês" href={`/master/agenda?v=mes&d=${next.toISOString().slice(0, 10)}`} className="btn h-10 px-2"><ChevronRight /></Link>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted mb-1">{["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((w) => <span key={w}>{w}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((x) => {
          const day = avail.filter((a) => a.class_date === x);
          const b = day.reduce((s2, a) => s2 + a.booked, 0), c = day.reduce((s2, a) => s2 + a.capacity, 0);
          const inMonth = x >= first;
          return (
            <Link key={x} href={`/master/agenda?d=${x}`} className={`rounded-lg p-1 h-16 border text-left ${x === today ? "border-brand" : "border-line"} ${inMonth ? "bg-card" : "opacity-30"}`}>
              <span className="text-sm font-medium">{dayNum(x)}</span>
              {c > 0 && <span className="block text-[11px] text-muted">{b} alunos</span>}
              {c > 0 && <span className="block h-1 rounded bg-line mt-1"><span className="block h-1 rounded bg-brand" style={{ width: `${Math.min(100, (b / c) * 100)}%` }} /></span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
