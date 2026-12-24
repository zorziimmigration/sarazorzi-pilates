import { EFFORT, label, SIDE_LABEL, regionLabel, CONDITIONS, GOALS, type IntakeAnswers, type RegionAnswer } from "@/lib/intake";
import type { Anamnesis } from "@/lib/clinical";

/** Avaliação da fisioterapeuta. Uma por linha em clinical_assessments; a assinada não muda. */
export type AssessmentData = {
  chief?: string; injuries?: string; conditions?: string; medications?: string; goals?: string;
  clearance?: string; clearance_notes?: string;
  pain?: number; pain_map?: RegionAnswer[];
  posture?: Record<string, string[]>; posture_notes?: string;
  mobility?: Record<string, string>; mobility_notes?: string;
  strength?: Record<string, string>; balance?: string; breathing?: string; strength_notes?: string;
  tests?: Record<string, string>; floor_cm?: string; tests_notes?: string;
  diagnosis?: string;
  frequency?: string; equipment?: string[]; avoid?: string[]; avoid_notes?: string; care?: string; plan_notes?: string;
  student_goal?: string; reeval_days?: number; evaluated_on?: string;
};
export type Assessment = {
  id: string; client_id: string; status: "draft" | "signed"; data: AssessmentData; step: number; evaluated_on: string;
  signer_name: string | null; crefito: string | null; signature: string | null; signed_at: string | null; created_at: string;
};
type Opts = readonly (readonly [string, string])[];

export const POSTURE: { id: string; label: string; options: Opts }[] = [
  { id: "cabeca", label: "Cabeça", options: [["ok", "Alinhada"], ["anterior", "Anteriorizada"], ["inclinada", "Inclinada"], ["rodada", "Rodada"]] },
  { id: "ombros", label: "Ombros", options: [["ok", "Alinhados"], ["protusos", "Protusos"], ["elevado_d", "Direito elevado"], ["elevado_e", "Esquerdo elevado"]] },
  { id: "coluna", label: "Coluna", options: [["ok", "Alinhada"], ["escoliose", "Escoliose"], ["hipercifose", "Hipercifose"], ["lordose_cervical", "Hiperlordose cervical"], ["lordose_lombar", "Hiperlordose lombar"], ["retificada", "Retificada"]] },
  { id: "quadril", label: "Quadril", options: [["ok", "Alinhado"], ["anteversao", "Anteversão"], ["retroversao", "Retroversão"], ["desnivel", "Desnível"]] },
  { id: "joelhos", label: "Joelhos", options: [["ok", "Alinhados"], ["valgo", "Valgos"], ["varo", "Varos"], ["recurvato", "Hiperestendidos"], ["flexo", "Em flexão"]] },
  { id: "pes", label: "Pés", options: [["ok", "Neutros"], ["plano", "Planos"], ["cavo", "Cavos"], ["pronado", "Pronados"], ["supinado", "Supinados"]] },
];
export const MOBILITY: Opts = [["cervical", "Coluna cervical"], ["toracica", "Coluna torácica"], ["lombar", "Coluna lombar"], ["ombros", "Ombros"], ["quadril", "Quadril"], ["tornozelos", "Tornozelos"], ["posterior", "Posterior da coxa"], ["flexores", "Flexores do quadril"], ["peitoral", "Peitoral"]];
export const MOBILITY_LEVELS: Opts = [["3", "Boa"], ["2", "Reduzida"], ["1", "Muito reduzida"]];
export const STRENGTH: Opts = [["core", "Abdômen e core"], ["coluna", "Musculatura da coluna"], ["gluteos", "Glúteos"], ["superiores", "Braços e ombros"], ["inferiores", "Pernas"], ["assoalho", "Assoalho pélvico"]];
export const STRENGTH_LEVELS: Opts = [["3", "Boa"], ["2", "Regular"], ["1", "Fraca"]];
export const BALANCE: Opts = [["3", "Bom"], ["2", "Regular"], ["1", "Ruim"]];
export const BREATHING: Opts = [["diafragmatica", "Diafragmática"], ["apical", "Apical (peito)"], ["mista", "Mista"], ["bloqueio", "Prende ao esforço"]];
export const TESTS: Opts = [["lasegue", "Lasègue"], ["slump", "Slump"], ["thomas", "Thomas"], ["trendelenburg", "Trendelenburg"], ["adams", "Adams (escoliose)"], ["ober", "Ober"], ["faber", "Patrick (Faber)"], ["romberg", "Romberg"]];
export const TEST_RESULTS: Opts = [["neg", "Negativo"], ["pos", "Positivo"]];
export const FREQUENCY: Opts = [["1", "1 vez por semana"], ["2", "2 vezes por semana"], ["3", "3 vezes por semana"], ["outra", "Outra"]];
export const AVOID: Opts = [["flexao", "Flexão da coluna"], ["extensao", "Extensão da coluna"], ["rotacao", "Rotação da coluna"], ["impacto", "Impacto"], ["carga", "Carga alta"], ["overhead", "Carga acima da cabeça"], ["agachamento", "Agachamento profundo"], ["inversao", "Posições invertidas"], ["prono", "Deitar de barriga para baixo"], ["supino", "Muito tempo de barriga para cima"], ["apneia", "Prender a respiração"], ["latex", "Faixas de látex"]];
export const REEVAL = [30, 45, 60, 90, 120, 180];

export const STEPS = [
  ["queixa", "Queixa e histórico"], ["dor", "Dor"], ["postura", "Postura"], ["mobilidade", "Mobilidade e flexibilidade"],
  ["forca", "Força, equilíbrio e respiração"], ["testes", "Testes"], ["diagnostico", "Diagnóstico"], ["plano", "Plano de tratamento"], ["assinar", "Revisar e assinar"],
] as const;
export type AssessmentStep = typeof STEPS[number][0];

/** Mesmo critério de public.sign_assessment. */
export function assessmentError(step: AssessmentStep, d: AssessmentData): string | null {
  const has = (s?: string) => (s ?? "").trim().length >= 2;
  if (step === "queixa" && !has(d.chief)) return "Preencha a queixa principal.";
  if (step === "dor" && typeof d.pain !== "number") return "Marque a dor de 0 a 10.";
  if (step === "diagnostico" && !has(d.diagnosis)) return "Preencha o diagnóstico fisioterapêutico.";
  return null;
}

const names = (opts: Opts, v?: string[]) => (v ?? []).map((x) => label(opts, x)).join(", ");
export const regionsText = (r?: RegionAnswer[]) => (r ?? []).map((x) => `${regionLabel(x.id)}${x.side ? ` (${SIDE_LABEL[x.side].toLowerCase()})` : ""}${x.intensity != null ? ` ${x.intensity}/10` : ""}`).join(", ");

/** Primeira avaliação: aproveita o que já foi respondido, para a Sara só conferir. */
export function startFrom({ last, legacy, intake }: { last?: AssessmentData; legacy?: Anamnesis | null; intake?: IntakeAnswers }): AssessmentData {
  // Reavaliação: mantém histórico e plano; o que é medido no corpo começa em branco.
  if (last) {
    const { chief, injuries, conditions, medications, goals, clearance, clearance_notes, diagnosis, frequency, equipment, avoid, avoid_notes, care, plan_notes, student_goal, reeval_days } = last;
    return { chief, injuries, conditions, medications, goals, clearance, clearance_notes, diagnosis, frequency, equipment, avoid, avoid_notes, care, plan_notes, student_goal, reeval_days };
  }
  if (legacy) return {
    chief: legacy.chief_complaint ?? "", injuries: legacy.injuries ?? "", conditions: legacy.conditions ?? "", medications: legacy.medications ?? "", goals: legacy.goals ?? "",
    clearance: legacy.medical_clearance ? "sim" : undefined, clearance_notes: legacy.clearance_notes ?? "", pain: legacy.pain_level ?? undefined, pain_map: legacy.pain_map ?? [],
    posture_notes: legacy.posture_notes ?? "", student_goal: legacy.student_goal_note ?? "", reeval_days: legacy.reevaluation_days,
  };
  if (!intake) return {};
  const h = intake.history ?? {}, yes = (k: string, t: string) => h[k]?.answer === "sim" ? (h[k]?.detail ? `${t}: ${h[k]!.detail}` : t) : "";
  const regions = intake.no_pain ? [] : (intake.regions ?? []);
  return {
    chief: intake.no_pain ? "Sem dor" : regions.length ? `Dor: ${regions.map((r) => (r.id === "outra" ? intake.other_region : regionLabel(r.id))).join(", ").toLowerCase()}` : "",
    injuries: [yes("lesao", "Lesão"), yes("hernia", "Hérnia de disco"), yes("cirurgia", "Cirurgia"), yes("trauma", "Trauma, fratura ou queda"), yes("acidente", "Acidente recente")].filter(Boolean).join("\n"),
    conditions: [(intake.conditions ?? []).filter((x) => x !== "nenhuma").map((x) => (x === "outros" ? intake.conditions_other : label(CONDITIONS, x))).filter(Boolean).join(", "), yes("gestante", "Gestante ou parto no último ano"),
      ...(intake.effort ?? []).filter((x) => x !== "nenhuma").map((x) => `${label(EFFORT, x)} ao fazer esforço`)].filter(Boolean).join("\n"),
    medications: h.medicamento?.answer === "sim" ? h.medicamento.detail || "Usa medicamento contínuo" : "",
    goals: (intake.goals ?? []).map((x) => (x === "outros" ? intake.goals_other : label(GOALS, x))).filter(Boolean).join(", "),
    clearance: intake.clearance === "sim" ? "sim" : intake.clearance === "nao" ? "nao" : undefined, clearance_notes: intake.clearance_note ?? "",
    pain: intake.no_pain ? 0 : regions.length ? Math.max(...regions.map((r) => r.intensity ?? 0)) : undefined, pain_map: regions,
  };
}

/** Campos medidos, na mesma ordem, para resumo e comparação. `rank` maior é melhor. */
export type Measure = { key: string; group: string; label: string; text: string; rank: number | null };
export function measuresOf(d: AssessmentData): Measure[] {
  const lvl = (group: string, items: Opts, levels: Opts, v?: Record<string, string>) => items.map(([k, l]) => ({ key: `${group}.${k}`, group, label: l, text: v?.[k] ? label(levels, v[k]) : "", rank: v?.[k] ? Number(v[k]) : null }));
  const cm = d.floor_cm ? Number(d.floor_cm.replace(",", ".")) : NaN;
  return [
    { key: "pain", group: "Dor", label: "Dor", text: d.pain != null ? `${d.pain} de 10` : "", rank: d.pain != null ? -d.pain : null },
    ...POSTURE.map((p) => ({ key: `post.${p.id}`, group: "Postura", label: p.label, text: names(p.options, d.posture?.[p.id]), rank: null })),
    ...lvl("Mobilidade e flexibilidade", MOBILITY, MOBILITY_LEVELS, d.mobility),
    ...lvl("Força", STRENGTH, STRENGTH_LEVELS, d.strength),
    { key: "balance", group: "Equilíbrio e respiração", label: "Equilíbrio", text: d.balance ? label(BALANCE, d.balance) : "", rank: d.balance ? Number(d.balance) : null },
    { key: "breathing", group: "Equilíbrio e respiração", label: "Respiração", text: d.breathing ? label(BREATHING, d.breathing) : "", rank: null },
    ...TESTS.map(([k, l]) => ({ key: `test.${k}`, group: "Testes", label: l, text: d.tests?.[k] ? label(TEST_RESULTS, d.tests[k]) : "", rank: d.tests?.[k] ? (d.tests[k] === "neg" ? 1 : 0) : null })),
    { key: "floor", group: "Testes", label: "Dedos ao chão", text: d.floor_cm ? `${d.floor_cm} cm` : "", rank: Number.isFinite(cm) ? -cm : null },
  ];
}
/** Plano e textos, para o resumo. */
export function planOf(d: AssessmentData): [string, string][] {
  return [
    ["Diagnóstico fisioterapêutico", d.diagnosis ?? ""],
    ["Frequência", label(FREQUENCY, d.frequency)], ["Aparelhos", (d.equipment ?? []).join(", ")],
    ["Exercícios a evitar", [names(AVOID, d.avoid), d.avoid_notes].filter(Boolean).join(". ")],
    ["Cuidados", d.care ?? ""], ["Condutas e progressão", d.plan_notes ?? ""], ["Objetivo que o aluno vê", d.student_goal ?? ""],
  ];
}
export function historyOf(d: AssessmentData): [string, string][] {
  return [
    ["Queixa principal", d.chief ?? ""], ["Lesões e cirurgias", d.injuries ?? ""], ["Condições de saúde", d.conditions ?? ""], ["Medicamentos", d.medications ?? ""], ["Objetivos", d.goals ?? ""],
    ["Liberação médica", [d.clearance === "sim" ? "Sim" : d.clearance === "nao" ? "Não" : "", d.clearance_notes].filter(Boolean).join(". ")],
    ["Regiões de dor", regionsText(d.pain_map)],
  ];
}
