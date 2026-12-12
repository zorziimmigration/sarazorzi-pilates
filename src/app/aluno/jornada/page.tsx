import { requireRole } from "@/lib/supabase/server";
import { todayISO, firstName, shortDate } from "@/lib/format";
import { Award, HeartPulse } from "lucide-react";
import { PainChart } from "@/components/pain-chart";

const MILESTONES = [1, 10, 25, 50, 100, 200];

export default async function Jornada() {
  const { sb, user } = await requireRole("student");
  const { data: me } = await sb.from("student_profile").select("id, full_name, joined_on").eq("user_id", user.id).single();
  const { data: done } = await sb.from("bookings").select("class_date")
    .eq("client_id", me!.id).in("status", ["presente", "reposicao"]).order("class_date");
  const { data: s } = await sb.from("student_settings").select("class_minutes").single();
  const [{ data: evoData }, { data: goal }] = await Promise.all([sb.rpc("my_evolution"), sb.rpc("my_goal")]);
  const evolution = (evoData ?? []) as { session_date: string; pain_before: number | null; pain_after: number | null; student_note: string | null }[];
  const list = done ?? [];
  const total = list.length;
  const today = todayISO();
  const thisMonth = list.filter((b) => b.class_date.startsWith(today.slice(0, 7))).length;
  const months = Math.max(0, (Number(today.slice(0, 4)) - Number(me!.joined_on.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(me!.joined_on.slice(5, 7)));
  const hours = Math.round((total * (s?.class_minutes ?? 60)) / 60);
  const byMonth = new Map<string, number>();
  list.forEach((b) => byMonth.set(b.class_date.slice(0, 7), (byMonth.get(b.class_date.slice(0, 7)) ?? 0) + 1));
  const last6 = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - (5 - i));
    const k = d.toISOString().slice(0, 7);
    return { k, label: new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(d).replace(".", ""), n: byMonth.get(k) ?? 0 };
  });
  const max = Math.max(1, ...last6.map((m) => m.n));
  const reached = MILESTONES.filter((m) => total >= m);
  const nextM = MILESTONES.find((m) => total < m);
  const name = firstName(me?.full_name);

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-3xl">Minha jornada</h1>
      {reached.length > 0 && (
        <section className="rounded-3xl bg-brand text-brand-ink p-6">
          <p className="text-lg">Parabéns{name ? `, ${name}` : ""}!</p>
          <p className="text-3xl font-semibold mt-1">Você completou {total} {total === 1 ? "aula" : "aulas"}.</p>
          <p className="opacity-85 mt-2 text-sm">Cada movimento faz parte da sua jornada de cuidado.</p>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Stat n={thisMonth} l="Aulas este mês" />
        <Stat n={total} l="Aulas no total" />
        <Stat n={`${hours}h`} l="Horas praticadas" />
        <Stat n={months < 1 ? "Novo" : `${months} ${months === 1 ? "mês" : "meses"}`} l={`No estúdio desde ${shortDate(me!.joined_on)}`} />
      </div>
      {(evolution.length > 0 || goal) && (
        <section className="card space-y-3" aria-label="Minha evolução">
          <h2 className="font-semibold flex items-center gap-2"><HeartPulse size={18} className="text-accent" aria-hidden /> Minha evolução</h2>
          {goal && <p className="text-sm"><span className="text-muted">Seu objetivo: </span>{goal as string}</p>}
          <ul className="space-y-2">
            {evolution.filter((e) => e.student_note).slice(0, 5).map((e, i) => (
              <li key={i} className="rounded-xl bg-brand-soft p-3 text-sm">
                <p className="text-xs text-muted">{shortDate(e.session_date)}{e.pain_after != null ? ` · dor ${e.pain_after}/10` : ""}</p>
                <p>{e.student_note}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PainChart evolutions={evolution} title="Sua dor ao longo das aulas" />
      <section className="card">
        <h2 className="font-semibold mb-3">Frequência mensal</h2>
        <div className="flex items-end gap-3 h-32" role="img" aria-label={last6.map((m) => `${m.label}: ${m.n} aulas`).join(", ")}>
          {last6.map((m) => (
            <div key={m.k} className="flex-1 flex flex-col items-center gap-1">
              <span className="text-xs text-muted">{m.n}</span>
              <div className="w-full rounded-t-lg bg-brand" style={{ height: `${(m.n / max) * 80 + 4}px` }} />
              <span className="text-xs text-muted capitalize">{m.label}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <h2 className="font-semibold mb-3">Marcos</h2>
        <ul className="grid grid-cols-3 gap-3">
          {MILESTONES.map((m) => {
            const ok = total >= m;
            return (
              <li key={m} className={`rounded-xl p-3 text-center border ${ok ? "border-accent bg-brand-soft" : "border-line opacity-50"}`}>
                <Award className={`mx-auto ${ok ? "text-accent" : "text-muted"}`} aria-hidden />
                <p className="text-sm mt-1">{m === 1 ? "Primeira aula" : `${m} aulas`}</p>
                <span className="sr-only">{ok ? "conquistado" : "ainda não"}</span>
              </li>
            );
          })}
        </ul>
        {nextM && <p className="text-sm text-muted mt-3">Faltam {nextM - total} aulas para o próximo marco.</p>}
      </section>
    </div>
  );
}
function Stat({ n, l }: { n: number | string; l: string }) {
  return <div className="card"><p className="text-2xl font-semibold">{n}</p><p className="text-sm text-muted">{l}</p></div>;
}
