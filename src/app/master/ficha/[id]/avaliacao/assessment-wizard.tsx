"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronLeft, ChevronRight, Cloud } from "lucide-react";
import { Chip, exclusive, Multi, Single } from "@/components/choice";
import { MapInput, PainButtons } from "@/components/pain-input";
import { RiskAlert } from "@/components/risk-alert";
import { SignaturePad, signedEnough } from "@/components/signature-pad";
import { AssessmentSummary } from "@/components/assessment-summary";
import { EQUIPMENT } from "@/lib/clinical";
import { leaveScreen, useBackStep } from "@/lib/nav-memory";
import { shortDate } from "@/lib/format";
import { BETTER, DURATION, label, WORSE, type RegionAnswer } from "@/lib/intake";
import {
  assessmentError, AVOID, BALANCE, bmi, BREATHING, CORE_CONTROL, FLAGS, FLAGS_URGENT, FREQUENCY, FUNC, GAIT, IMPACT, MECHANISM, MMT, MMT_GRADES, MOBILITY, MOBILITY_LEVELS, PAIN_KIND, PELVIC_SIGNS, POSTURE, PROGNOSIS,
  REEVAL, REFLEX, REFLEX_GRADES, ROM, SENSATION, SHORT, SIDES, SQUAT, STEPS, STRENGTH, STRENGTH_LEVELS, TEST_REGIONS, TEST_RESULTS, TEST_SIDES, VIEWS, VITALS, type AssessmentData, type Row,
} from "@/lib/assessment";
import { saveAssessmentDraft, signAssessment } from "../../actions";

type Opts = readonly (readonly [string, string])[];
type MapKey = "mobility" | "strength" | "tests" | "short" | "rom" | "mmt" | "reflex" | "func" | "vitals";

export function AssessmentWizard({ clientId, name, initial, initialStep, previous, fromIntake, intakeRegions, risks, signer, today }: {
  clientId: string; name: string; initial: AssessmentData; initialStep: number; previous: { on: string; data: AssessmentData } | null;
  fromIntake: boolean; intakeRegions: RegionAnswer[]; risks: string[]; signer: { name: string; crefito: string }; today: string;
}) {
  const [d, setD] = useState<AssessmentData>(initial);
  const [i, setI] = useState(Math.min(initialStep, STEPS.length - 1));
  const [step, title] = STEPS[i];
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "ok" | "fail">("idle");
  const [sign, setSign] = useState({ ...signer, path: "" });
  const [pending, start] = useTransition();
  const first = useRef(true);
  const last = previous?.data;

  // salvamento automático, um por vez e sempre com a versão mais nova
  const queue = useRef(Promise.resolve());
  const done = useRef(false);
  const waiting = useRef<{ d: AssessmentData; i: number } | null>(null);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("saving");
    waiting.current = { d, i };
    const t = setTimeout(() => {
      waiting.current = null;
      queue.current = queue.current.then(async () => {
        if (done.current) return;
        const r = await saveAssessmentDraft(clientId, d, i).catch(() => ({ error: "x" }));
        setSaved("error" in r ? "fail" : "ok");
      });
    }, 700);
    return () => clearTimeout(t);
  }, [clientId, d, i]);

  // saiu antes de o salvamento automático rodar: grava agora
  useEffect(() => () => { const w = waiting.current; if (w && !done.current) void saveAssessmentDraft(clientId, w.d, w.i); }, [clientId]);

  const up = (p: Partial<AssessmentData>) => { setErr(null); setD((x) => ({ ...x, ...p })); };
  const go = (n: number) => { setErr(null); setI(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  useBackStep(i > 0 ? () => go(i - 1) : null);
  const next = () => { const e = assessmentError(step, d); if (e) setErr(e); else go(i + 1); };
  const ready = sign.name.trim().length >= 5 && sign.crefito.trim().length >= 3 && signedEnough(sign.path);
  const finish = () => {
    const bad = STEPS.findIndex(([s]) => assessmentError(s, d));
    if (bad >= 0) { setI(bad); setErr(assessmentError(STEPS[bad][0], d)); window.scrollTo({ top: 0 }); return; }
    start(async () => {
      await queue.current;
      done.current = true;
      const r = await signAssessment(clientId, d, { name: sign.name, crefito: sign.crefito, path: sign.path.trim() });
      if (r?.error) { done.current = false; setErr(r.error); }
    });
  };
  const text = (k: keyof AssessmentData & string, l: string, ph = "", rows = 2) => (
    <div><label className="label" htmlFor={k}>{l}</label><textarea id={k} rows={rows} maxLength={3000} className="input h-auto py-3" placeholder={ph} value={(d[k] as string | undefined) ?? ""} onChange={(e) => up({ [k]: e.target.value })} /></div>
  );
  const put = (k: MapKey, id: string, v?: string) => { const { [id]: _old, ...rest } = d[k] ?? {}; void _old; up({ [k]: v ? { ...rest, [id]: v } : rest }); };
  const count = (k: MapKey, ids: string[]) => ids.filter((x) => d[k]?.[x]).length;
  const keys = (rows: Row[]) => rows.flatMap((r) => (r.both ? [`${r.id}.D`, `${r.id}.E`] : [r.id]));
  const pairs = (k: MapKey, rows: (Row & { unit?: string; hint?: string })[], grades?: Opts) => (
    <div className="divide-y divide-line">{rows.map((r) => (
      <Pair key={r.id} label={r.label} hint={r.hint ?? (r.ref != null ? `Referência ${r.ref}°` : undefined)} both={r.both} unit={r.unit ?? (k === "rom" ? "°" : undefined)} grades={grades}
        get={(id) => d[k]?.[r.id + id] ?? ""} before={(id) => last?.[k]?.[r.id + id]} set={(id, v) => put(k, r.id + id, v || undefined)} />))}</div>
  );
  const scale = (k: MapKey, items: Opts, levels: Opts) => (
    <div className="card divide-y divide-line py-2">
      {items.map(([id, l]) => <Scale key={id} label={l} levels={levels} value={d[k]?.[id]} before={last?.[k]?.[id]} onChange={(v) => put(k, id, v)} />)}
    </div>
  );
  const pct = Math.round(((i + 1) / STEPS.length) * 100);

  return (
    <div className="space-y-6" data-autosave>
      <header className="space-y-3">
        <div className="flex items-center justify-between gap-3"><p className="min-w-0 break-words font-medium">{name}</p><button type="button" className="btn -mr-3 h-11 shrink-0 px-3 text-sm text-brand" onClick={leaveScreen}>Salvar e sair</button></div>
        <p className="flex justify-between gap-3"><span className="eyebrow">{previous ? "Reavaliação" : "Avaliação"}</span><span className="text-xs text-muted">Etapa {i + 1} de {STEPS.length}</span></p>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#dbe5f1]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso"><div className="h-full bg-gradient-to-r from-brand via-[#7f8f88] to-gold transition-all duration-500" style={{ width: `${pct}%` }} /></div>
        <h1 className="font-serif text-4xl leading-[1.08]">{title}</h1>
        <p className="flex items-center gap-1 text-xs text-muted" aria-live="polite"><Cloud size={13} aria-hidden />{saved === "saving" ? "Salvando…" : saved === "ok" ? "Salvo automaticamente" : saved === "fail" ? "Sem conexão: tentaremos de novo" : "Só a queixa, a dor e o diagnóstico são obrigatórios"}</p>
        <details key={step} className="group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-medium text-brand [&::-webkit-details-marker]:hidden">Ir para outra etapa <ChevronDown size={16} className="transition group-open:rotate-180" aria-hidden /></summary>
          <ol className="card divide-y divide-line px-5 py-1">{STEPS.map(([id, t], n) => <li key={id}><button type="button" aria-current={n === i ? "step" : undefined} onClick={() => go(n)} className={`flex min-h-11 w-full items-center gap-3 py-2 text-left leading-snug ${n === i ? "font-medium text-brand" : ""}`}><span className="w-5 shrink-0 text-sm text-muted">{n + 1}</span>{t}</button></li>)}</ol>
        </details>
      </header>

      {i === 0 && <RiskAlert risks={risks} />}
      {i === 0 && fromIntake && <p className="card bg-brand-soft text-sm">Já trouxemos as respostas do aluno. Confira e ajuste o que precisar.</p>}
      {previous && i >= 1 && i <= 8 && <p className="text-sm text-muted">O resultado de {shortDate(previous.on)} aparece ao lado de cada item.</p>}

      {step === "queixa" && <div className="space-y-5">
        {text("chief", "Queixa principal", "Ex.: dor lombar ao ficar sentada")}
        <Ask q="Há quanto tempo?"><Single options={DURATION} value={d.onset} onChange={(onset) => up({ onset })} /></Ask>
        <Ask q="Como começou?"><Single options={MECHANISM} value={d.mechanism} onChange={(mechanism) => up({ mechanism })} /></Ask>
        <More title="História, o que piora e melhora, impacto no dia" n={(d.story?.trim() ? 1 : 0) + (d.worse?.length ?? 0) + (d.better?.length ?? 0) + (d.impact?.length ?? 0)}><div className="space-y-6 py-4">
          {text("story", "História da queixa", "Ex.: começou após mudança de cadeira, piora no fim do dia", 3)}
          <Ask q="O que piora"><Multi options={WORSE.filter(([k]) => k !== "outros")} value={d.worse} onChange={(v) => up({ worse: exclusive(d.worse, v, "nada") })} /></Ask>
          <Ask q="O que melhora"><Multi options={BETTER.filter(([k]) => k !== "outros")} value={d.better} onChange={(v) => up({ better: exclusive(d.better, v, "nada") })} /></Ask>
          <Ask q="O que ficou difícil no dia a dia"><Multi options={IMPACT} value={d.impact} onChange={(impact) => up({ impact })} /></Ask>
        </div></More>
        {text("injuries", "Lesões e cirurgias")}
        {text("conditions", "Condições de saúde")}
        {text("medications", "Medicamentos em uso")}
        <More title="Exames, tratamentos e rotina" n={[d.treatments, d.exams, d.family, d.routine].filter((x) => x?.trim()).length}><div className="space-y-5 py-4">
          {text("treatments", "Tratamentos anteriores", "Ex.: fisioterapia em 2024, com melhora")}
          {text("exams", "Exames e laudos", "Ex.: ressonância de março, protrusão em L4-L5")}
          {text("family", "Histórico familiar")}
          {text("routine", "Trabalho, rotina e atividade física")}
        </div></More>
        {text("goals", "Objetivos")}
        <Ask q="Tem liberação médica?"><Single options={[["sim", "Sim"], ["nao", "Não"]]} value={d.clearance} onChange={(clearance) => up({ clearance })} /></Ask>
        {text("clearance_notes", "Observações da liberação", "Ex.: liberada sem impacto")}
      </div>}
      {step === "dor" && <div className="space-y-6">
        <div className="card"><PainButtons name="pain" label="Dor hoje, de 0 a 10" defaultValue={d.pain} onChange={(pain) => up({ pain: pain ?? undefined })} />{last?.pain != null && <p className="mt-2 text-sm text-muted">Antes: {last.pain}</p>}</div>
        <MapInput name="pain_map" label="Toque no corpo onde dói" withIntensity defaultValue={d.pain_map} prefill={{ label: "Usar o mapa do aluno", regions: intakeRegions }} onChange={(pain_map) => up({ pain_map })} />
        <Ask q="Como é a dor"><Multi options={PAIN_KIND} value={d.pain_kind} onChange={(pain_kind) => up({ pain_kind })} /></Ask>
        <div className="grid grid-cols-2 gap-3">{([["pain_worst", "No pior momento"], ["pain_best", "No melhor momento"]] as const).map(([k, l]) => (
          <div key={k}><label className="label" htmlFor={k}>{l}</label><select id={k} className="input" value={d[k] ?? ""} onChange={(e) => up({ [k]: e.target.value || undefined })}><option value="">0 a 10</option>{Array.from({ length: 11 }, (_, n) => <option key={n}>{n}</option>)}</select></div>))}</div>
        {text("irradiates", "Irradia para onde?", "Ex.: desce pela perna direita até o joelho")}
      </div>}
      {step === "alerta" && <div className="space-y-8">
        <Ask q="Sinais de alerta"><Multi options={FLAGS} value={d.flags} onChange={(v) => up({ flags: exclusive(d.flags, v, "nenhum") })} />
          {!!d.flags?.length && !d.flags.includes("nenhum") && <p className="flex gap-3 rounded-2xl border border-danger/40 bg-[#fdf3f1] p-4 text-sm leading-relaxed" role="status"><AlertTriangle size={19} className="mt-0.5 shrink-0 text-danger" aria-hidden />
            {d.flags.some((x) => FLAGS_URGENT.includes(x)) ? "Um destes sinais pode precisar de avaliação médica com urgência. Considere não iniciar os exercícios e registre a conduta." : "Avalie se é preciso conversar com o médico antes de iniciar e registre a conduta."}</p>}
          {text("flags_notes", "Conduta e observações", "Ex.: encaminhada ao médico antes de iniciar")}</Ask>
        <Ask q="Medidas"><div className="grid grid-cols-2 gap-3">
          {VITALS.map(([k, l, u]) => <div key={k}><label className="label" htmlFor={`v_${k}`}>{l} ({u})</label><input id={`v_${k}`} className="input" inputMode={k === "pa" ? "text" : "decimal"} maxLength={7} placeholder={k === "pa" ? "120/80" : ""} value={d.vitals?.[k] ?? ""} onChange={(e) => put("vitals", k, e.target.value.replace(/[^\d,./]/g, "") || undefined)} />{last?.vitals?.[k] && <p className="mt-1 text-xs text-muted">Antes: {last.vitals[k]}</p>}</div>)}
          <div><p className="label">IMC</p><p className="flex h-12 items-center font-serif text-2xl" aria-live="polite">{bmi(d.vitals) || <span className="font-sans text-sm text-muted">Peso e altura</span>}</p></div>
        </div></Ask>
      </div>}
      {step === "postura" && <div className="space-y-8">
        {!Object.keys(d.posture ?? {}).length && <button type="button" className="btn-soft w-full" onClick={() => up({ posture: Object.fromEntries(POSTURE.map((p) => [p.id, ["ok"]])) })}>Tudo alinhado, ajustar só o que muda</button>}
        {POSTURE.map((p) => (
          <Ask key={p.id} q={p.label} before={(last?.posture?.[p.id] ?? []).map((x) => label(p.options, x)).join(", ")}>
            <Multi options={p.options} value={d.posture?.[p.id]} onChange={(v) => up({ posture: { ...d.posture, [p.id]: exclusive(d.posture?.[p.id], v, "ok") } })} />
          </Ask>
        ))}
        <More title="Detalhar de frente, de lado e de costas" n={VIEWS.reduce((t, v) => t + (d.views?.[v.id]?.length ?? 0), 0)}><div className="space-y-6 py-4">
          {VIEWS.map((v) => <Ask key={v.id} q={v.label} before={(last?.views?.[v.id] ?? []).map((x) => label(v.options, x)).join(", ")}><Multi options={v.options} value={d.views?.[v.id]} onChange={(x) => up({ views: { ...d.views, [v.id]: x } })} /></Ask>)}
        </div></More>
        <Ask q="Marcha" before={(last?.gait ?? []).map((x) => label(GAIT, x)).join(", ")}><Multi options={GAIT} value={d.gait} onChange={(v) => up({ gait: exclusive(d.gait, v, "ok") })} /></Ask>
        {text("posture_notes", "Observações")}
      </div>}
      {step === "mobilidade" && <div className="space-y-5"><Ask q="Visão geral">{scale("mobility", MOBILITY, MOBILITY_LEVELS)}</Ask>
        <Ask q="Graus por articulação"><p className="text-sm text-muted">Abra só a região que você mediu.</p>
          <div className="space-y-2.5">{ROM.map((g) => <More key={g.id} title={g.label} n={count("rom", keys(g.rows))}>{pairs("rom", g.rows)}</More>)}</div></Ask>
        <More title="Encurtamentos musculares" n={count("short", SHORT.map(([k]) => k))}><div className="divide-y divide-line">{SHORT.map(([k, l]) => <Scale key={k} label={l} levels={SIDES} value={d.short?.[k]} before={last?.short?.[k]} onChange={(v) => put("short", k, v)} />)}</div></More>
        {text("mobility_notes", "Observações")}</div>}
      {step === "forca" && <div className="space-y-8">
        <Ask q="Visão geral">{scale("strength", STRENGTH, STRENGTH_LEVELS)}</Ask>
        <Ask q="Força de 0 a 5"><p className="text-sm text-muted">0 sem contração, 3 vence a gravidade, 5 força normal.</p>
          <div className="space-y-2.5">{MMT.map((g) => <More key={g.id} title={g.label} n={count("mmt", keys(g.rows))}>{pairs("mmt", g.rows, MMT_GRADES)}</More>)}</div></Ask>
        <More title="Sensibilidade e reflexos" n={(d.sensation ? 1 : 0) + count("reflex", keys(REFLEX))}><div className="space-y-5 py-4">
          <Ask q="Sensibilidade" before={last?.sensation ? label(SENSATION, last.sensation) : ""}><Single options={SENSATION} value={d.sensation} onChange={(sensation) => up({ sensation })} /></Ask>
          {text("sensation_where", "Onde", "Ex.: lateral da perna esquerda (L5)")}
          <Ask q="Reflexos">{pairs("reflex", REFLEX, REFLEX_GRADES)}</Ask>
        </div></More>
        <div className="card py-2"><Scale label="Equilíbrio" levels={BALANCE} value={d.balance} before={last?.balance} onChange={(balance) => up({ balance })} /></div>
        {text("strength_notes", "Observações")}
      </div>}
      {step === "respiracao" && <div className="space-y-8">
        <Ask q="Respiração" before={last?.breathing ? label(BREATHING, last.breathing) : ""}><Single options={BREATHING} value={d.breathing} onChange={(breathing) => up({ breathing })} /></Ask>
        <div className="card py-2"><Scale label="Ativação do core" levels={CORE_CONTROL} value={d.core} before={last?.core} onChange={(core) => up({ core })} /></div>
        <Ask q="Assoalho pélvico" before={(last?.pelvic ?? []).map((x) => label(PELVIC_SIGNS, x)).join(", ")}><Multi options={PELVIC_SIGNS} value={d.pelvic} onChange={(v) => { const p = exclusive(d.pelvic, v, "nenhum"); up({ pelvic: exclusive(d.pelvic, p, "nao_avaliado") }); }} /></Ask>
        <div><label className="label" htmlFor="diastasis">Diástase abdominal, em cm{last?.diastasis ? ` (antes: ${last.diastasis})` : ""}</label><input id="diastasis" className="input" inputMode="decimal" maxLength={4} placeholder="Ex.: 2" value={d.diastasis ?? ""} onChange={(e) => up({ diastasis: e.target.value.replace(/[^\d,.]/g, "") })} /></div>
        {text("breathing_notes", "Observações")}
      </div>}
      {step === "testes" && <div className="space-y-5">
        <p className="text-sm text-muted">Abra só as regiões testadas. Se der positivo, toque no lado.</p>
        <div className="space-y-2.5">{TEST_REGIONS.map((g) => <More key={g.id} title={g.label} n={count("tests", g.tests.map((t) => t.id))}><div className="divide-y divide-line">
          {g.tests.map((t) => <Scale key={t.id} label={t.label} hint={t.hint} levels={t.both ? TEST_SIDES : TEST_RESULTS} value={d.tests?.[t.id]} before={last?.tests?.[t.id]} onChange={(v) => put("tests", t.id, v)} />)}</div></More>)}</div>
        {text("tests_notes", "Outros testes e resultados", "", 4)}
      </div>}
      {step === "funcional" && <div className="space-y-6">
        <Ask q="Agachamento" before={(last?.squat ?? []).map((x) => label(SQUAT, x)).join(", ")}><Multi options={SQUAT} value={d.squat} onChange={(v) => up({ squat: exclusive(d.squat, v, "ok") })} /></Ask>
        <div className="card py-1">{pairs("func", FUNC)}</div>
        <div><label className="label" htmlFor="floor">Dedos ao chão, em cm{last?.floor_cm ? ` (antes: ${last.floor_cm})` : ""}</label><input id="floor" className="input" inputMode="decimal" maxLength={5} placeholder="Ex.: 12" value={d.floor_cm ?? ""} onChange={(e) => up({ floor_cm: e.target.value.replace(/[^\d,.]/g, "") })} /></div>
        {text("func_notes", "Observações", "Ex.: compensa com o ombro direito")}
      </div>}
      {step === "diagnostico" && <div className="space-y-6">
        {text("diagnosis", "Diagnóstico fisioterapêutico", "Ex.: lombalgia mecânica com encurtamento de cadeia posterior", 6)}
        <Ask q="Prognóstico"><Single options={PROGNOSIS} value={d.prognosis} onChange={(prognosis) => up({ prognosis })} /></Ask>
        {text("prognosis_notes", "Evolução esperada", "Ex.: melhora da dor em 6 a 8 semanas, com boa adesão")}
        {text("referral", "Encaminhamento", "Ex.: ortopedista, para avaliar exame de imagem")}
      </div>}
      {step === "plano" && <div className="space-y-8">
        <Ask q="Metas com prazo"><div className="space-y-4">
          {text("goal_short", "Em 30 dias", "Ex.: dor de 6 para 3 ao ficar sentada")}
          {text("goal_mid", "Em 90 dias", "Ex.: prancha por 45 segundos")}
          {text("goal_long", "Em 6 meses", "Ex.: voltar a correr sem dor")}</div></Ask>
        <Ask q="Frequência"><Single options={FREQUENCY} value={d.frequency} onChange={(frequency) => up({ frequency })} /></Ask>
        <Ask q="Aparelhos"><Multi options={EQUIPMENT.map((x) => [x, x] as const)} value={d.equipment} onChange={(equipment) => up({ equipment })} /></Ask>
        <Ask q="Exercícios a evitar"><Multi options={AVOID} value={d.avoid} onChange={(avoid) => up({ avoid })} />{text("avoid_notes", "Outros a evitar")}</Ask>
        {text("care", "Cuidados durante a aula", "Ex.: apoio lombar, pausas curtas")}
        {text("plan_notes", "Condutas e progressão", "", 4)}
        <div><label className="label" htmlFor="sessions">Sessões previstas</label><input id="sessions" className="input" inputMode="numeric" maxLength={3} placeholder="Ex.: 24" value={d.sessions ?? ""} onChange={(e) => up({ sessions: e.target.value.replace(/\D/g, "") })} /></div>
        {text("discharge", "Critério de alta ou manutenção", "Ex.: sem dor por 4 semanas e metas alcançadas")}
        {text("student_goal", "Objetivo que o aluno pode ver (opcional)", "Ex.: fortalecer o core e aliviar a lombar")}
        <Ask q="Reavaliar em"><div className="grid grid-cols-3 gap-2.5">{REEVAL.map((n) => <Chip key={n} on={(d.reeval_days ?? 60) === n} onClick={() => up({ reeval_days: n })}>{n} dias</Chip>)}</div></Ask>
      </div>}
      {step === "assinar" && <div className="space-y-6">
        <AssessmentSummary d={d} first={null} />
        <section className="card space-y-5 ring-1 ring-gold/50">
          <h2 className="font-serif text-2xl">Assinatura da fisioterapeuta</h2>
          <div><label className="label" htmlFor="on">Data da avaliação</label><input id="on" type="date" max={today} className="input" value={d.evaluated_on ?? today} onChange={(e) => up({ evaluated_on: e.target.value })} /></div>
          <div><label className="label" htmlFor="signer">Nome completo</label><input id="signer" className="input" autoComplete="name" maxLength={200} value={sign.name} onChange={(e) => setSign({ ...sign, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="crefito">CREFITO</label><input id="crefito" className="input" maxLength={30} placeholder="Ex.: 3/000000-F" value={sign.crefito} onChange={(e) => setSign({ ...sign, crefito: e.target.value })} /></div>
          <SignaturePad path={sign.path} onChange={(path) => { setErr(null); setSign((x) => ({ ...x, path })); }} />
          <p className="text-sm text-muted">Depois de assinada, a avaliação não muda. Para atualizar, faça uma nova.</p>
        </section>
      </div>}

      {err && <p className="card border-danger/50 bg-[#fdf3f1] text-sm text-danger" role="alert">{err}</p>}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 flex gap-2.5 border-t border-line bg-bg/90 px-5 py-3 backdrop-blur-lg md:bottom-0">
        {i > 0 && <button type="button" className="btn-soft flex-1" onClick={() => go(i - 1)}><ChevronLeft size={18} aria-hidden /> Voltar</button>}
        {step !== "assinar" ? <button type="button" className="btn-primary flex-[2]" onClick={next}>Continuar <ChevronRight size={18} aria-hidden /></button>
          : <button type="button" className="btn-primary flex-[2]" disabled={pending || !ready} onClick={finish}><Check size={18} aria-hidden /> {pending ? "Assinando…" : "Assinar avaliação"}</button>}
      </div>
    </div>
  );
}

function Ask({ q, before, children }: { q: string; before?: string; children: React.ReactNode }) {
  return <section className="space-y-3"><div><h2 className="font-serif text-xl leading-snug">{q}</h2>{before && <p className="text-sm text-muted">Antes: {before}</p>}</div>{children}</section>;
}
/** Parte opcional, recolhida. Mostra quantos itens já foram preenchidos. */
function More({ title, n, children }: { title: string; n: number; children: React.ReactNode }) {
  return (
    <details className="card group p-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3 font-medium leading-snug [&::-webkit-details-marker]:hidden"><span className="flex-1">{title}</span>
        {n > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-xs text-brand-ink" aria-label={`${n} preenchidos`}>{n}</span>}<ChevronDown size={19} className="shrink-0 text-accent transition group-open:rotate-180" aria-hidden /></summary>
      <div className="border-t border-line px-5 pb-2">{children}</div>
    </details>
  );
}
/** Uma medida, com lado direito e esquerdo quando há. */
function Pair({ label: l, hint, both, unit, grades, get, before, set }: { label: string; hint?: string; both?: boolean; unit?: string; grades?: Opts; get: (id: string) => string; before: (id: string) => string | undefined; set: (id: string, v: string) => void }) {
  return (
    <div className="flex items-start gap-3 py-3.5" role="group" aria-label={l}>
      <p className="min-w-0 flex-1 pt-1 font-medium leading-snug">{l}{hint && <span className="block text-sm font-normal text-muted">{hint}</span>}</p>
      {(both ? [[".D", "Dir.", "direito"], [".E", "Esq.", "esquerdo"]] : [["", unit ?? "Grau", ""]]).map(([id, short, side]) => (
        <label key={id} className="w-[4.4rem] shrink-0 text-center text-xs text-muted"><span aria-hidden>{short}{both && unit ? ` (${unit})` : ""}</span><span className="sr-only">{l} {side}</span>
          {grades ? <select className="input mt-1 h-11 px-2 text-center" value={get(id)} onChange={(e) => set(id, e.target.value)}><option value="" />{grades.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            : <input className="input mt-1 h-11 px-1 text-center" inputMode="decimal" maxLength={5} value={get(id)} onChange={(e) => set(id, e.target.value.replace(/[^\d,.]/g, ""))} />}
          {before(id) && <span className="mt-1 block">Antes {before(id)}</span>}</label>))}
    </div>
  );
}
/** Uma linha, um toque. Tocar de novo limpa. */
function Scale({ label: l, hint, levels, value, before, onChange }: { label: string; hint?: string; levels: Opts; value?: string; before?: string; onChange: (v?: string) => void }) {
  return (
    <div className="space-y-2 py-3.5" role="group" aria-label={l}>
      <p className="flex justify-between gap-3 font-medium leading-snug"><span>{l}{hint && <span className="block text-sm font-normal text-muted">{hint}</span>}</span>{before && <span className="shrink-0 text-sm font-normal text-muted">Antes: {label(levels, before)}</span>}</p>
      <div className="flex gap-2">
        {levels.map(([id, t]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(value === id ? undefined : id)}
            className={`min-h-11 flex-1 rounded-xl border px-1.5 text-sm leading-tight transition active:scale-[.98] ${value === id ? "border-brand bg-brand font-medium text-brand-ink" : "border-line bg-card"}`}>{t}</button>
        ))}
      </div>
    </div>
  );
}
