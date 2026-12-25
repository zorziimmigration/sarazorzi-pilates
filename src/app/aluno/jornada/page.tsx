import { requireRole } from "@/lib/supabase/server";
import { todayISO, firstName, shortDate } from "@/lib/format";
import { Award, FileHeart, HeartPulse, Quote } from "lucide-react";
import { LinkRow, PageHeader, Ring, SectionTitle } from "@/components/ui";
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
  const hours = Math.round((total * (s?.class_minutes ?? 50)) / 60);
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

  const prevM = reached[reached.length - 1] ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Evolução e conquistas" title="Minha jornada" />
      <section className="card-hero">
        <div className="flex items-center gap-6">
          <Ring light value={nextM ? (total - prevM) / (nextM - prevM) : 1} size={124} stroke={7}>
            <span className="block font-serif text-5xl leading-none">{total}</span>
            <span className="text-xs text-white/75">{total === 1 ? "aula" : "aulas"}</span>
          </Ring>
          <div className="min-w-0">
            <p className="font-serif text-3xl leading-tight">{total > 0 ? `Parabéns${name ? `, ${name}` : ""}!` : `Bem-vinda(o)${name ? `, ${name}` : ""}!`}</p>
            <p className="mt-2 text-sm text-white/80">{nextM ? `${nextM - total === 1 ? "Falta 1 aula" : `Faltam ${nextM - total} aulas`} para ${nextM === 1 ? "sua primeira conquista" : `o marco de ${nextM}`}.` : "Você alcançou todos os marcos."}</p>
          </div>
        </div>
        <div className="gold-rule mt-6 opacity-60" aria-hidden />
        <p className="mt-4 text-center font-serif text-lg italic text-[#f6ead0]">Cada movimento faz parte da sua jornada de cuidado.</p>
      </section>
      <dl className="card grid grid-cols-3 divide-x divide-line px-0 text-center">
        <Stat n={thisMonth} l="neste mês" />
        <Stat n={`${hours}h`} l="praticadas" />
        <Stat n={months < 1 ? "Novo" : months} l={months < 1 ? "no estúdio" : months === 1 ? "mês no estúdio" : "meses no estúdio"} />
      </dl>
      {(evolution.length > 0 || goal) && (
        <section aria-label="Minha evolução">
          <SectionTitle icon={<HeartPulse />}>Minha evolução</SectionTitle>
          <div className="card space-y-4">
            {goal && <div className="rounded-2xl bg-gold-soft p-4 ring-1 ring-inset ring-gold/35"><p className="eyebrow">Seu objetivo</p><p className="mt-1.5 font-serif text-xl leading-snug">{goal as string}</p></div>}
            {evolution.some((e) => e.student_note) && (
              <ul className="space-y-4">
                {evolution.filter((e) => e.student_note).slice(0, 5).map((e, i) => (
                  <li key={i} className="flex gap-3">
                    <Quote size={17} className="mt-1 shrink-0 text-gold" aria-hidden />
                    <div><p>{e.student_note}</p><p className="mt-1 text-xs text-muted">{shortDate(e.session_date)}{e.pain_after != null ? ` · dor ${e.pain_after}/10` : ""}</p></div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      <ul className="card p-0"><LinkRow href="/aluno/evolucao" icon={<FileHeart />} title="Relatórios e fotos" sub="O que a Sara compartilhou com você" /></ul>
      <PainChart evolutions={evolution} title="Sua dor ao longo das aulas" />
      <section className="card">
        <h2 className="font-serif text-2xl">Frequência mensal</h2>
        <div className="mt-5 flex h-40 items-end gap-3" role="img" aria-label={last6.map((m) => `${m.label}: ${m.n} aulas`).join(", ")}>
          {last6.map((m, i) => (
            <div key={m.k} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-sm font-medium">{m.n}</span>
              <div className={`sz-grow w-full max-w-10 rounded-t-xl ${i === last6.length - 1 ? "bg-gradient-to-t from-[#c9a352] to-[#ecd59b]" : "bg-gradient-to-t from-[#3567a3] to-[#7ba3d0]"}`} style={{ height: `${(m.n / max) * 96 + 4}px` }} />
              <span className="text-xs text-muted capitalize">{m.label}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <SectionTitle icon={<Award />}>Marcos</SectionTitle>
        <ul className="card grid grid-cols-3 gap-x-3 gap-y-6">
          {MILESTONES.map((m) => {
            const ok = total >= m;
            return (
              <li key={m} className="text-center">
                <span className={`mx-auto grid size-[4.5rem] place-items-center rounded-full font-serif text-2xl ${ok ? "bg-gradient-to-br from-[#d3ab58] via-[#f3e0ad] to-[#c39a45] text-[#3a2c0a] shadow-[0_10px_20px_-10px_rgba(147,112,42,.8)] ring-1 ring-[#b8913f] ring-offset-[3px] ring-offset-card" : "border border-dashed border-[#b9c6d6] text-muted"}`} aria-hidden>{m}</span>
                <p className={`mt-3 text-sm ${ok ? "font-medium" : "text-muted"}`}>{m === 1 ? "Primeira aula" : `${m} aulas`}</p>
                <span className="sr-only">{ok ? "conquistado" : "ainda não"}</span>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="text-center text-xs text-muted">No estúdio desde {shortDate(me!.joined_on)}</p>
    </div>
  );
}
function Stat({ n, l }: { n: number | string; l: string }) {
  return <div className="flex flex-col-reverse justify-end px-2"><dt className="text-xs text-muted">{l}</dt><dd className="font-serif text-4xl leading-tight">{n}</dd></div>;
}
