"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { UserRound, Printer, Plus, AlertTriangle, Camera, Eye, FileText, Trash2, ShieldCheck } from "lucide-react";
import { saveEvolution, deleteEvolution } from "../actions";
import { EQUIPMENT, reevalDue, type Anamnesis, type Evolution } from "@/lib/clinical";
import type { Assessment } from "@/lib/assessment";
import { useBackStep } from "@/lib/nav-memory";
import { shortDate } from "@/lib/format";
import { checkinText, type Checkin } from "@/lib/checkin";
import { AssessmentPanel } from "./assessment-panel";
import { Avatar, LinkRow, Pill } from "@/components/ui";
import { PainChart } from "@/components/pain-chart";
import { BodyMap } from "@/components/body-map";
import { MapInput, PainButtons, ProgressButtons, PROGRESS } from "@/components/pain-input";
import { EvolutionScore } from "@/components/evolution-score";
import { SIDE_LABEL, regionLabel, type RegionAnswer } from "@/lib/intake";

type Client = { id: string; full_name: string | null; email: string; birth_date: string | null; phone: string | null; joined_on: string; photo_path?: string | null };

export function FichaHeader({ client, today }: { client: Client; today: string }) {
  const name = client.full_name || client.email;
  const age = client.birth_date ? Math.floor((Date.parse(today) - Date.parse(client.birth_date)) / 31557600000) : null;
  return (
    <div className="space-y-6 print:space-y-3">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/master/alunos/${client.id}`} className="btn h-11 -ml-2 px-2 text-muted"><UserRound size={18} aria-hidden /> Página do aluno</Link>
        <button className="btn-soft h-11 text-sm" onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimir / PDF</button>
      </div>
      <header className="flex items-center gap-5">
        <Avatar name={name} photo={client.photo_path} size="lg" />
        <div className="min-w-0">
          <p className="eyebrow">Ficha confidencial</p>
          <h1 className="mt-1 font-serif text-[2.1rem] leading-[1.05]">{name}</h1>
          <p className="mt-1.5 text-sm text-muted">{age != null ? `${age} anos · ` : ""}No estúdio desde {shortDate(client.joined_on)}</p>
        </div>
      </header>
    </div>
  );
}

export function FichaView({ client, anamnesis, assessments, evolutions, missingTables, today, newSession, checkins = [], intakeRegions = [] }: {
  client: Client; anamnesis: Anamnesis | null; assessments: Assessment[]; evolutions: Evolution[]; missingTables: boolean; today: string; intakeRegions?: RegionAnswer[]; checkins?: Checkin[];
  newSession: { booking: string; date: string } | null;
}) {
  const [evo, setEvo] = useState<Evolution | "new" | null>(newSession ? "new" : null);
  useBackStep(evo && !newSession ? () => setEvo(null) : null); // vindo do Início, a seta volta para o Início
  const re = reevalDue(anamnesis, today);

  return (
    <div className="space-y-6 print:space-y-3">
      {missingTables && (
        <p className="card border-danger text-sm" role="alert">A ficha clínica ainda não foi ativada no banco de dados. Rode a migração <b>0010_clinical_records.sql</b> no Supabase.</p>
      )}

      {re?.overdue && (
        <p className="flex gap-3 rounded-3xl border border-gold/45 bg-gold-soft p-4 text-sm"><AlertTriangle size={18} className="text-accent shrink-0" aria-hidden /> Reavaliação vencida desde {shortDate(re.due)}. Faça uma nova avaliação para comparar.</p>
      )}

      {!missingTables && <AssessmentPanel clientId={client.id} list={assessments}>{anamnesis && <div className="card"><AnamnesisSummary a={anamnesis} due={re?.due} /></div>}</AssessmentPanel>}

      <ul className="card divide-y divide-line p-0 print:hidden">
        <LinkRow href={`/master/ficha/${client.id}/postura`} icon={<Camera />} title="Fotos de postura" sub="Antes e depois, com linhas de referência" />
        <LinkRow href={`/master/ficha/${client.id}/relatorio`} icon={<FileText />} title="Relatório de evolução" sub="PDF para o aluno guardar ou levar ao médico" />
      </ul>

      <EvolutionScore
        initialPain={anamnesis?.pain_level ?? (intakeRegions.length ? Math.max(...intakeRegions.map((r) => r.intensity ?? 0)) : null)}
        initialRegions={anamnesis?.pain_map?.length ? anamnesis.pain_map : intakeRegions} evolutions={evolutions} />
      <PainChart evolutions={evolutions} />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl">Evolução <span className="text-muted">({evolutions.length})</span></h2>
          {!evo && <button className="btn-primary h-11 text-sm print:hidden" onClick={() => setEvo("new")}><Plus size={16} aria-hidden /> Registrar sessão</button>}
        </div>
        {evo && (
          <EvolutionForm e={evo === "new" ? null : evo} checkin={evo === "new" ? checkins.find((c) => (newSession ? c.booking_id === newSession.booking : c.class_date === today)) : undefined} lastRegions={evolutions.find((x) => x.pain_regions?.length)?.pain_regions ?? anamnesis?.pain_map ?? intakeRegions} clientId={client.id} booking={evo === "new" ? newSession?.booking : undefined}
            date={evo === "new" ? newSession?.date ?? today : evo.session_date} onDone={() => setEvo(null)} />
        )}
        {evolutions.length === 0 ? <p className="card text-sm text-muted">Nenhuma sessão registrada ainda.</p> : (
          <ol className="relative space-y-3 border-l border-gold/50 pl-5">
            {evolutions.map((e) => (
              <li key={e.id} className="card relative space-y-2 break-inside-avoid before:absolute before:-left-[1.62rem] before:top-7 before:size-2.5 before:rounded-full before:bg-gold before:ring-4 before:ring-bg">
                <div className="flex items-center justify-between">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-serif text-xl">{shortDate(e.session_date)}</span>{e.pain_before != null || e.pain_after != null ? <Pill tone="brand">dor {e.pain_before ?? "?"} → {e.pain_after ?? "?"}</Pill> : null}
                    {(() => { const p = PROGRESS.find(([id]) => id === e.progress); return p ? <span className="rounded-full px-2.5 py-1 text-xs font-medium leading-none text-white" style={{ background: p[3] }}>{p[1]}</span> : null; })()}</p>
                  <div className="-mr-2 flex shrink-0 items-center print:hidden">
                    {e.shared_with_student && <span title="Visível para o aluno" className="text-accent"><Eye size={16} aria-label="Visível para o aluno" /></span>}
                    <button className="min-h-11 px-2 text-sm font-medium text-brand" onClick={() => setEvo(e)}>Editar</button>
                    <button className="grid size-11 place-items-center text-muted" aria-label="Excluir" onClick={() => { if (confirm("Excluir este registro?")) deleteEvolution(e.id, client.id); }}><Trash2 size={15} /></button>
                  </div>
                </div>
                <p className="whitespace-pre-line text-[.95rem] leading-relaxed">{e.summary}</p>
                {e.student_note && <p className="rounded-2xl bg-gold-soft px-4 py-3 text-sm">Para o aluno: “{e.student_note}”{e.shared_with_student ? "" : " (não compartilhado)"}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="text-xs text-muted flex items-center gap-1"><ShieldCheck size={14} aria-hidden /> Dados de saúde protegidos (LGPD). Visíveis apenas para a fisioterapeuta e o Master.</p>
    </div>
  );
}

function AnamnesisSummary({ a, due }: { a: Anamnesis; due?: string }) {
  const rows: [string, string | null][] = [
    ["Queixa principal", a.chief_complaint], ["Lesões e cirurgias", a.injuries], ["Condições de saúde", a.conditions],
    ["Medicamentos", a.medications], ["Dor inicial", a.pain_level != null ? `${a.pain_level}/10` : null],
    ["Regiões de dor", a.pain_map?.length ? a.pain_map.map((r) => `${regionLabel(r.id)}${r.side ? ` (${SIDE_LABEL[r.side].toLowerCase()})` : ""}${r.intensity != null ? ` ${r.intensity}/10` : ""}`).join(", ") : a.pain_areas.join(", ") || null], ["Avaliação física / postural", a.posture_notes],
    ["Objetivos", a.goals], ["Liberação médica", a.medical_clearance ? `Sim${a.clearance_notes ? ` · ${a.clearance_notes}` : ""}` : `Não${a.clearance_notes ? ` · ${a.clearance_notes}` : ""}`],
    ["Objetivo visível ao aluno", a.student_goal_note],
  ];
  return (
    <div className="space-y-4">
      {a.pain_map && a.pain_map.length > 0 && <div className="max-w-xs mx-auto"><BodyMap regions={a.pain_map} /></div>}
      <dl className="grid gap-4 sm:grid-cols-2">
        {rows.map(([t, v]) => <div key={t}><dt className="text-xs text-muted">{t}</dt><dd className={v ? "whitespace-pre-line" : "text-sm text-muted"}>{v || "Não preenchido"}</dd></div>)}
      </dl>
      <p className="text-xs text-muted">Avaliado em {shortDate(a.evaluated_on)}{due ? ` · reavaliar em ${shortDate(due)}` : ""}{a.health_consent ? " · termo LGPD aceito" : " · termo LGPD pendente"}</p>
    </div>
  );
}

function EvolutionForm({ e, checkin, lastRegions, clientId, booking, date, onDone }: { e: Evolution | null; checkin?: Checkin; lastRegions?: RegionAnswer[] | null; clientId: string; booking?: string; date: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveEvolution, null);
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="card space-y-5 print:hidden" aria-label="Registro de evolução">
      <h3 className="font-serif text-2xl">{e ? "Editar sessão" : "Evolução da sessão"}</h3>
      <input type="hidden" name="client_id" value={clientId} />
      {e && <input type="hidden" name="id" value={e.id} />}
      {booking && <input type="hidden" name="booking_id" value={booking} />}
      <div><label className="label" htmlFor="session_date">Data</label><input id="session_date" name="session_date" type="date" className="input" defaultValue={date} required /></div>
      <ProgressButtons name="progress" defaultValue={e?.progress} />
      <div className="space-y-2">
        <PainButtons name="pain_before" label="Dor antes da aula" defaultValue={e ? e.pain_before : checkin?.pain} />
        {checkin && <p className="text-sm text-muted">Antes da aula, o aluno contou: {checkinText(checkin)}.{checkin.note && ` “${checkin.note}”`}</p>}
      </div>
      <PainButtons name="pain_after" label="Dor depois da aula" defaultValue={e?.pain_after} />
      <MapInput name="pain_regions" label="Onde dói hoje (opcional)" withIntensity defaultValue={e?.pain_regions}
        prefill={lastRegions?.length ? { label: "Repetir mapa anterior", regions: lastRegions } : null} />
      <Chips n="equipment" l="Aparelhos" options={EQUIPMENT} d={e?.equipment} />
      <T l="O que foi trabalhado" n="worked_on" d={e?.worked_on} ph="Exercícios, foco da aula, progressões…" />
      <T l="Observações clínicas (privado)" n="notes" d={e?.notes} ph="Como o paciente respondeu, limitações, compensações…" />
      <T l="Plano para a próxima aula" n="next_plan" d={e?.next_plan} rows={2} />
      <div className="rounded-2xl bg-gold-soft ring-1 ring-inset ring-gold/35 p-4 space-y-3">
        <T l="Recado para o aluno (opcional)" n="student_note" d={e?.student_note} rows={2} ph="Ex.: Ótima evolução na mobilidade do quadril!" />
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="shared_with_student" defaultChecked={e?.shared_with_student ?? false} className="mt-0.5 size-5 shrink-0 accent-[var(--brand)]" /> Mostrar recado e dor na área do aluno</label>
      </div>
      <p className="text-xs text-muted">Ao salvar, o app gera um resumo padronizado da sessão.</p>
      {state?.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={onDone}>Cancelar</button>
        <button className="btn-primary flex-1" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}

function T({ l, n, d, rows = 3, ph }: { l: string; n: string; d?: string | null; rows?: number; ph?: string }) {
  return <div><label className="label" htmlFor={n}>{l}</label><textarea id={n} name={n} rows={rows} className="input h-auto py-3" defaultValue={d ?? ""} placeholder={ph} /></div>;
}
function Chips({ n, l, options, d }: { n: string; l: string; options: string[]; d?: string[] }) {
  return (
    <fieldset><legend className="label">{l}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="cursor-pointer">
            <input type="checkbox" name={n} value={o} defaultChecked={d?.includes(o)} className="peer sr-only" />
            <span className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm transition peer-checked:bg-brand peer-checked:text-brand-ink peer-checked:border-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand">{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
