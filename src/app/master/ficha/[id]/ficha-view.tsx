"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, Printer, Plus, ClipboardList, AlertTriangle, Eye, Trash2, ShieldCheck } from "lucide-react";
import { saveAnamnesis, saveEvolution, deleteEvolution } from "../actions";
import { EQUIPMENT, reevalDue, type Anamnesis, type Evolution } from "@/lib/clinical";
import { shortDate } from "@/lib/format";
import { PainChart } from "@/components/pain-chart";
import { BodyMap } from "@/components/body-map";
import { MapInput, PainButtons, ProgressButtons, PROGRESS } from "@/components/pain-input";
import { EvolutionScore } from "@/components/evolution-score";
import { SIDE_LABEL, regionLabel, type RegionAnswer } from "@/lib/intake";

type Client = { id: string; full_name: string | null; email: string; birth_date: string | null; phone: string | null; joined_on: string };

export function FichaView({ client, anamnesis, evolutions, missingTables, today, newSession, intakeRegions = [] }: {
  client: Client; anamnesis: Anamnesis | null; evolutions: Evolution[]; missingTables: boolean; today: string; intakeRegions?: RegionAnswer[];
  newSession: { booking: string; date: string } | null;
}) {
  const [editAn, setEditAn] = useState(!anamnesis && !newSession);
  const [evo, setEvo] = useState<Evolution | "new" | null>(newSession ? "new" : null);
  const re = reevalDue(anamnesis, today);
  const name = client.full_name || client.email;
  const age = client.birth_date ? Math.floor((Date.parse(today) - Date.parse(client.birth_date)) / 31557600000) : null;

  return (
    <div className="space-y-4 print:space-y-3">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/master/alunos" className="btn h-10 px-2 text-muted"><ArrowLeft size={18} aria-hidden /> Alunos</Link>
        <button className="btn-soft h-10" onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimir / PDF</button>
      </div>
      <header>
        <p className="text-xs tracking-widest text-muted">FICHA CLÍNICA · CONFIDENCIAL</p>
        <h1 className="font-serif text-3xl">{name}</h1>
        <p className="text-sm text-muted">{age != null ? `${age} anos · ` : ""}No estúdio desde {shortDate(client.joined_on)}</p>
      </header>

      {missingTables && (
        <p className="card border-danger text-sm" role="alert">A ficha clínica ainda não foi ativada no banco de dados. Rode a migração <b>0010_clinical_records.sql</b> no Supabase.</p>
      )}

      {re?.overdue && (
        <p className="card flex gap-2 text-sm bg-brand-soft"><AlertTriangle size={18} className="text-accent shrink-0" aria-hidden /> Reavaliação vencida desde {shortDate(re.due)}. Refaça os testes e atualize a anamnese.</p>
      )}

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold flex items-center gap-2"><ClipboardList size={18} aria-hidden /> Anamnese</h2>
          {anamnesis && !editAn && <button className="btn h-9 text-brand print:hidden" onClick={() => setEditAn(true)}>Editar</button>}
        </div>
        {editAn ? <AnamnesisForm a={anamnesis} clientId={client.id} today={today} intakeRegions={intakeRegions} onDone={() => setEditAn(false)} />
          : anamnesis ? <AnamnesisSummary a={anamnesis} due={re?.due} />
          : <p className="text-sm text-muted">Nenhuma anamnese registrada.</p>}
      </section>

      <EvolutionScore
        initialPain={anamnesis?.pain_level ?? (intakeRegions.length ? Math.max(...intakeRegions.map((r) => r.intensity ?? 0)) : null)}
        initialRegions={anamnesis?.pain_map?.length ? anamnesis.pain_map : intakeRegions} evolutions={evolutions} />
      <PainChart evolutions={evolutions} />

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Evolução ({evolutions.length})</h2>
          {!evo && <button className="btn-primary h-10 print:hidden" onClick={() => setEvo("new")}><Plus size={16} aria-hidden /> Registrar sessão</button>}
        </div>
        {evo && (
          <EvolutionForm e={evo === "new" ? null : evo} lastRegions={evolutions.find((x) => x.pain_regions?.length)?.pain_regions ?? anamnesis?.pain_map ?? intakeRegions} clientId={client.id} booking={evo === "new" ? newSession?.booking : undefined}
            date={evo === "new" ? newSession?.date ?? today : evo.session_date} onDone={() => setEvo(null)} />
        )}
        {evolutions.length === 0 ? <p className="card text-sm text-muted">Nenhuma sessão registrada ainda.</p> : (
          <ol className="space-y-2">
            {evolutions.map((e) => (
              <li key={e.id} className="card text-sm space-y-1 break-inside-avoid">
                <div className="flex items-center justify-between">
                  <p className="font-medium">{shortDate(e.session_date)}{e.pain_before != null || e.pain_after != null ? ` · dor ${e.pain_before ?? "?"} → ${e.pain_after ?? "?"}` : ""}
                    {(() => { const p = PROGRESS.find(([id]) => id === e.progress); return p ? <span className="ml-2 rounded-full px-2 py-0.5 text-xs text-white" style={{ background: p[3] }}>{p[2]} {p[1]}</span> : null; })()}</p>
                  <div className="flex gap-1 print:hidden">
                    {e.shared_with_student && <span title="Visível para o aluno" className="text-accent"><Eye size={16} aria-label="Visível para o aluno" /></span>}
                    <button className="text-brand px-2" onClick={() => setEvo(e)}>Editar</button>
                    <button className="text-muted px-1" aria-label="Excluir" onClick={() => { if (confirm("Excluir este registro?")) deleteEvolution(e.id, client.id); }}><Trash2 size={15} /></button>
                  </div>
                </div>
                <p className="whitespace-pre-line">{e.summary}</p>
                {e.student_note && <p className="text-muted">Para o aluno: “{e.student_note}”{e.shared_with_student ? "" : " (não compartilhado)"}</p>}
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
    <div className="text-sm space-y-2">
      {a.pain_map && a.pain_map.length > 0 && <div className="max-w-xs mx-auto"><BodyMap regions={a.pain_map} /></div>}
      <dl className="grid gap-2 sm:grid-cols-2">
        {rows.filter(([, v]) => v).map(([t, v]) => <div key={t}><dt className="text-xs text-muted">{t}</dt><dd className="whitespace-pre-line">{v}</dd></div>)}
      </dl>
      <p className="text-xs text-muted">Avaliado em {shortDate(a.evaluated_on)}{due ? ` · reavaliar em ${shortDate(due)}` : ""}{a.health_consent ? " · termo LGPD aceito" : " · termo LGPD pendente"}</p>
    </div>
  );
}

function AnamnesisForm({ a, clientId, today, intakeRegions, onDone }: { a: Anamnesis | null; clientId: string; today: string; intakeRegions: RegionAnswer[]; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveAnamnesis, null);
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="client_id" value={clientId} />
      <T l="Queixa principal" n="chief_complaint" d={a?.chief_complaint} />
      <T l="Lesões e cirurgias" n="injuries" d={a?.injuries} />
      <T l="Condições de saúde (doenças, gestação, hipertensão…)" n="conditions" d={a?.conditions} />
      <T l="Medicamentos em uso" n="medications" d={a?.medications} rows={2} />
      <PainButtons name="pain_level" label="Dor atual (0 a 10)" defaultValue={a?.pain_level} />
      <MapInput name="pain_map" label="Mapa de dor (toque no corpo)" withIntensity defaultValue={a?.pain_map}
        prefill={{ label: "Usar o mapa que o aluno marcou", regions: intakeRegions }} />
      <T l="Avaliação física, postural e testes (flexibilidade, força…)" n="posture_notes" d={a?.posture_notes} />
      <T l="Objetivos" n="goals" d={a?.goals} rows={2} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="medical_clearance" defaultChecked={a?.medical_clearance} /> Possui liberação médica</label>
      <T l="Observações da liberação / restrições" n="clearance_notes" d={a?.clearance_notes} rows={2} />
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="evaluated_on">Data da avaliação</label><input id="evaluated_on" name="evaluated_on" type="date" className="input" defaultValue={a?.evaluated_on ?? today} /></div>
        <div><label className="label" htmlFor="reevaluation_days">Reavaliar a cada</label>
          <select id="reevaluation_days" name="reevaluation_days" className="input" defaultValue={a?.reevaluation_days ?? 60}>
            {[30, 45, 60, 90, 120, 180].map((d) => <option key={d} value={d}>{d} dias</option>)}
          </select></div>
      </div>
      <T l="Objetivo que o aluno pode ver (opcional)" n="student_goal_note" d={a?.student_goal_note} rows={2} ph="Ex.: Fortalecer o core e aliviar a lombar." />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="health_consent" defaultChecked={a?.health_consent} className="mt-1" /> O aluno autorizou o registro dos seus dados de saúde para acompanhamento fisioterapêutico (LGPD).</label>
      {state?.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
      <div className="flex gap-2">
        {a && <button type="button" className="btn flex-1" onClick={onDone}>Cancelar</button>}
        <button className="btn-primary flex-1" disabled={pending}>{pending ? "Salvando…" : "Salvar anamnese"}</button>
      </div>
    </form>
  );
}

function EvolutionForm({ e, lastRegions, clientId, booking, date, onDone }: { e: Evolution | null; lastRegions?: RegionAnswer[] | null; clientId: string; booking?: string; date: string; onDone: () => void }) {
  const [state, action, pending] = useActionState(saveEvolution, null);
  useEffect(() => { if (state?.ok) onDone(); }, [state, onDone]);
  return (
    <form action={action} className="card space-y-3 print:hidden" aria-label="Registro de evolução">
      <h3 className="font-semibold">{e ? "Editar sessão" : "Evolução da sessão"}</h3>
      <input type="hidden" name="client_id" value={clientId} />
      {e && <input type="hidden" name="id" value={e.id} />}
      {booking && <input type="hidden" name="booking_id" value={booking} />}
      <div><label className="label" htmlFor="session_date">Data</label><input id="session_date" name="session_date" type="date" className="input" defaultValue={date} required /></div>
      <ProgressButtons name="progress" defaultValue={e?.progress} />
      <PainButtons name="pain_before" label="Dor antes da aula" defaultValue={e?.pain_before} />
      <PainButtons name="pain_after" label="Dor depois da aula" defaultValue={e?.pain_after} />
      <MapInput name="pain_regions" label="Onde dói hoje (opcional)" withIntensity defaultValue={e?.pain_regions}
        prefill={lastRegions?.length ? { label: "Repetir mapa anterior", regions: lastRegions } : null} />
      <Chips n="equipment" l="Aparelhos" options={EQUIPMENT} d={e?.equipment} />
      <T l="O que foi trabalhado" n="worked_on" d={e?.worked_on} ph="Exercícios, foco da aula, progressões…" />
      <T l="Observações clínicas (privado)" n="notes" d={e?.notes} ph="Como o paciente respondeu, limitações, compensações…" />
      <T l="Plano para a próxima aula" n="next_plan" d={e?.next_plan} rows={2} />
      <div className="rounded-xl bg-brand-soft p-3 space-y-2">
        <T l="Recado para o aluno (opcional)" n="student_note" d={e?.student_note} rows={2} ph="Ex.: Ótima evolução na mobilidade do quadril!" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="shared_with_student" defaultChecked={e?.shared_with_student ?? false} /> Mostrar recado e dor na área do aluno</label>
      </div>
      <p className="text-xs text-muted">Ao salvar, o app gera um resumo padronizado da sessão.</p>
      {state?.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={onDone}>Cancelar</button>
        <button className="btn-primary flex-1" disabled={pending}>{pending ? "Salvando…" : "Salvar evolução"}</button>
      </div>
    </form>
  );
}

function T({ l, n, d, rows = 3, ph }: { l: string; n: string; d?: string | null; rows?: number; ph?: string }) {
  return <div><label className="label" htmlFor={n}>{l}</label><textarea id={n} name={n} rows={rows} className="input h-auto py-2" defaultValue={d ?? ""} placeholder={ph} /></div>;
}
function Chips({ n, l, options, d }: { n: string; l: string; options: string[]; d?: string[] }) {
  return (
    <fieldset><legend className="label">{l}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="cursor-pointer">
            <input type="checkbox" name={n} value={o} defaultChecked={d?.includes(o)} className="peer sr-only" />
            <span className="inline-block rounded-full border border-line px-3 py-1 text-sm peer-checked:bg-brand peer-checked:text-brand-ink peer-checked:border-brand peer-focus-visible:outline-2 peer-focus-visible:outline-brand">{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
