import { BETTER, DURATION, EFFORT, EXAMS, WORK, WORSE, label, SIDE_LABEL, regionLabel, CONDITIONS, GOALS, type IntakeAnswers, type RegionAnswer } from "@/lib/intake";
import type { Anamnesis } from "@/lib/clinical";

/** Avaliação da fisioterapeuta. Uma por linha em clinical_assessments; a assinada não muda. */
export type AssessmentData = {
  // queixa
  onset?: string; mechanism?: string; worse?: string[]; better?: string[]; impact?: string[]; story?: string; treatments?: string; exams?: string; family?: string; routine?: string;
  // dor
  pain_kind?: string[]; pain_worst?: string; pain_best?: string; irradiates?: string;
  // segurança e medidas
  flags?: string[]; flags_notes?: string; vitals?: Record<string, string>;
  // exame por região. Chaves "movimento.D", "movimento.E" ou só "movimento"
  views?: Record<string, string[]>; gait?: string[]; rom?: Record<string, string>; short?: Record<string, string>; mmt?: Record<string, string>;
  sensation?: string; sensation_where?: string; reflex?: Record<string, string>; pelvic?: string[]; core?: string; diastasis?: string; breathing_notes?: string;
  func?: Record<string, string>; squat?: string[]; func_notes?: string;
  // conclusão
  prognosis?: string; prognosis_notes?: string; goal_short?: string; goal_mid?: string; goal_long?: string; sessions?: string; discharge?: string; referral?: string;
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

export const IMPACT: Opts = [["dormir", "Dormir"], ["sentar", "Ficar sentado"], ["em_pe", "Ficar em pé"], ["caminhar", "Caminhar"], ["escadas", "Subir escadas"], ["trabalho", "Trabalhar"], ["casa", "Cuidar da casa"], ["vestir", "Vestir e calçar"], ["esporte", "Exercício e esporte"], ["lazer", "Lazer"]];
export const MECHANISM: Opts = [["gradual", "Surgiu aos poucos"], ["esforco", "Esforço ou peso"], ["trauma", "Queda ou trauma"], ["repetitivo", "Movimento repetitivo"], ["cirurgia", "Depois de cirurgia"], ["gestacao", "Gestação ou parto"], ["sem_causa", "Sem causa aparente"]];
export const PAIN_KIND: Opts = [["pontada", "Pontada"], ["queimacao", "Queimação"], ["peso", "Peso ou pressão"], ["latejante", "Latejante"], ["choque", "Choque"], ["formigamento", "Formigamento"], ["rigidez", "Rigidez"], ["cansaco", "Cansaço muscular"]];
/** Sinais de alerta. Isolados não fecham diagnóstico, mas pedem atenção antes da aula. */
export const FLAGS: Opts = [["nenhum", "Nenhum sinal"], ["cancer", "Histórico de câncer"], ["peso", "Perda de peso sem motivo"], ["febre", "Febre, calafrios ou infecção recente"], ["noturna", "Dor à noite que não alivia"], ["trauma", "Trauma recente importante"], ["corticoide", "Osteoporose ou corticoide prolongado"], ["esfincter", "Alteração para urinar ou evacuar"], ["sela", "Dormência na região íntima"], ["fraqueza", "Fraqueza que vem piorando"], ["peito", "Dor no peito ou falta de ar"], ["tontura", "Tontura, desmaio ou visão alterada"], ["trombose", "Panturrilha inchada, quente e dolorida"]];
export const FLAGS_URGENT = ["esfincter", "sela", "fraqueza", "peito", "trombose"];
export const VITALS: [string, string, string][] = [["peso", "Peso", "kg"], ["altura", "Altura", "cm"], ["pa", "Pressão arterial", "mmHg"], ["fc", "Frequência cardíaca", "bpm"], ["spo2", "Saturação", "%"]];
export function bmi(v?: Record<string, string>) {
  const kg = Number(v?.peso?.replace(",", ".")), cm = Number(v?.altura?.replace(",", "."));
  return kg > 0 && cm >= 80 ? (kg / (cm / 100) ** 2).toFixed(1).replace(".", ",") : "";
}
/** Detalhe da postura, uma lista por vista. */
export const VIEWS: { id: string; label: string; options: Opts }[] = [
  { id: "anterior", label: "De frente", options: [["clav_d", "Clavícula direita mais alta"], ["clav_e", "Clavícula esquerda mais alta"], ["tales", "Triângulo de Tales assimétrico"], ["crista_d", "Crista ilíaca direita mais alta"], ["crista_e", "Crista ilíaca esquerda mais alta"], ["patela_med", "Patelas para dentro"], ["patela_lat", "Patelas para fora"], ["halux", "Hálux valgo"]] },
  { id: "lateral", label: "De lado", options: [["tronco_ant", "Tronco à frente"], ["tronco_post", "Tronco para trás"], ["abdome", "Abdome protuso"], ["ombro_int", "Ombros em rotação interna"], ["pelve_frente", "Pelve à frente"], ["joelho_hiper", "Joelhos hiperestendidos"]] },
  { id: "posterior", label: "De costas", options: [["alada_d", "Escápula alada direita"], ["alada_e", "Escápula alada esquerda"], ["escap_abd", "Escápulas afastadas"], ["gibosidade_d", "Gibosidade à direita"], ["gibosidade_e", "Gibosidade à esquerda"], ["glutea", "Pregas glúteas em desnível"], ["calc_valgo", "Calcâneos valgos"], ["calc_varo", "Calcâneos varos"]] },
];
export const GAIT: Opts = [["ok", "Sem alteração"], ["antalgica", "Protege o lado da dor"], ["claudicante", "Claudicante"], ["base", "Base alargada"], ["passo", "Passo curto"], ["apoio", "Usa apoio"]];

/** Uma linha medida. `both` tem lado direito e esquerdo; `ref` é a referência em graus. */
export type Row = { id: string; label: string; both?: boolean; ref?: number };
export type Region = { id: string; label: string; rows: Row[] };
const row = (id: string, label: string, ref?: number, both = true): Row => ({ id, label, ref, both });
/** Referências: AAOS. Tronco: tabela de amplitude do DSHS (Washington). São guias, não metas. */
export const ROM: Region[] = [
  { id: "cervical", label: "Coluna cervical", rows: [row("cerv_flex", "Flexão", 45, false), row("cerv_ext", "Extensão", 45, false), row("cerv_lat", "Inclinação lateral", 45), row("cerv_rot", "Rotação", 60)] },
  { id: "tronco", label: "Tronco e lombar", rows: [row("lomb_flex", "Flexão", 90, false), row("lomb_ext", "Extensão", 25, false), row("lomb_lat", "Inclinação lateral", 25), row("lomb_rot", "Rotação")] },
  { id: "ombro", label: "Ombro", rows: [row("omb_flex", "Flexão", 180), row("omb_ext", "Extensão", 60), row("omb_abd", "Abdução", 180), row("omb_re", "Rotação externa", 90), row("omb_ri", "Rotação interna", 70)] },
  { id: "cotovelo", label: "Cotovelo e punho", rows: [row("cot_flex", "Flexão do cotovelo", 150), row("cot_ext", "Extensão do cotovelo", 0), row("pun_flex", "Flexão do punho", 80), row("pun_ext", "Extensão do punho", 70)] },
  { id: "quadril", label: "Quadril", rows: [row("qua_flex", "Flexão", 120), row("qua_ext", "Extensão", 20), row("qua_abd", "Abdução", 40), row("qua_adu", "Adução", 20), row("qua_ri", "Rotação interna", 45), row("qua_re", "Rotação externa", 45)] },
  { id: "joelho", label: "Joelho", rows: [row("joe_flex", "Flexão", 135), row("joe_ext", "Extensão", 0)] },
  { id: "tornozelo", label: "Tornozelo", rows: [row("tor_dorsi", "Dorsiflexão", 20), row("tor_plantar", "Flexão plantar", 50)] },
];
export const SHORT: Opts = [["isquio", "Posterior da coxa"], ["iliopsoas", "Iliopsoas"], ["reto_femoral", "Reto femoral"], ["piriforme", "Piriforme"], ["tfl", "Tensor da fáscia lata"], ["adutores", "Adutores"], ["panturrilha", "Panturrilha"], ["paravertebrais", "Paravertebrais"], ["quadrado", "Quadrado lombar"], ["peitoral", "Peitoral"], ["trapezio", "Trapézio superior"]];
export const SIDES: Opts = [["D", "Direito"], ["E", "Esquerdo"], ["A", "Os dois"]];
export const MMT: Region[] = [
  { id: "tronco", label: "Tronco", rows: [row("abdominais", "Abdominais", undefined, false), row("extensores_tronco", "Extensores da coluna", undefined, false), row("obliquos", "Oblíquos")] },
  { id: "ombro", label: "Ombro e braço", rows: [row("m_omb_flex", "Flexores do ombro"), row("m_omb_abd", "Abdutores do ombro"), row("m_omb_re", "Rotadores externos"), row("m_omb_ri", "Rotadores internos"), row("m_escap", "Estabilizadores da escápula"), row("m_cot_flex", "Flexores do cotovelo"), row("m_cot_ext", "Extensores do cotovelo")] },
  { id: "quadril", label: "Quadril", rows: [row("m_qua_flex", "Flexores"), row("m_qua_ext", "Extensores"), row("m_qua_abd", "Abdutores"), row("m_qua_adu", "Adutores"), row("m_qua_re", "Rotadores externos")] },
  { id: "perna", label: "Joelho e tornozelo", rows: [row("m_joe_ext", "Extensores do joelho"), row("m_joe_flex", "Flexores do joelho"), row("m_dorsi", "Dorsiflexores"), row("m_plantar", "Flexores plantares")] },
];
export const MMT_GRADES: Opts = [["5", "5"], ["4", "4"], ["3", "3"], ["2", "2"], ["1", "1"], ["0", "0"]];
export const SENSATION: Opts = [["ok", "Preservada"], ["reduzida", "Reduzida"], ["aumentada", "Aumentada"], ["formigamento", "Formigamento"]];
export const REFLEX: Row[] = [row("bicipital", "Bicipital"), row("estilorradial", "Estilorradial"), row("tricipital", "Tricipital"), row("patelar", "Patelar"), row("aquileu", "Aquileu")];
export const REFLEX_GRADES: Opts = [["2", "2+"], ["1", "1+"], ["0", "0"], ["3", "3+"], ["4", "4+"]];
export const PELVIC_SIGNS: Opts = [["nenhum", "Sem queixa"], ["esforco", "Perda de urina ao esforço"], ["urgencia", "Urgência para urinar"], ["pressao", "Peso ou pressão pélvica"], ["dor", "Dor pélvica"], ["nao_avaliado", "Preferiu não falar"]];
export const CORE_CONTROL: Opts = [["3", "Ativa e mantém"], ["2", "Ativa, mas perde"], ["1", "Não ativa"]];

export const TEST_RESULTS: Opts = [["neg", "Negativo"], ["pos", "Positivo"]];
/** Testes com lado: "D", "E" ou "A" são positivos naquele lado. "pos" é de avaliações antigas. */
export const TEST_SIDES: Opts = [["neg", "Negativo"], ["D", "Direito"], ["E", "Esquerdo"], ["A", "Os dois"]];
const TEST_TEXT: Record<string, string> = { neg: "Negativo", pos: "Positivo", D: "Positivo à direita", E: "Positivo à esquerda", A: "Positivo dos dois lados" };
export type Test = { id: string; label: string; hint: string; both: boolean };
const test = (id: string, label: string, hint: string, both = true): Test => ({ id, label, hint, both });
export const TEST_REGIONS: { id: string; label: string; tests: Test[] }[] = [
  { id: "cervical", label: "Coluna cervical", tests: [test("spurling", "Spurling", "Raiz nervosa cervical"), test("distracao", "Distração cervical", "Alívio da raiz nervosa", false), test("ulnt", "Tensão neural do braço", "Nervo mediano")] },
  { id: "lombar", label: "Coluna lombar", tests: [test("lasegue", "Lasègue", "Raiz nervosa lombar"), test("slump", "Slump", "Tensão neural"), test("adams", "Adams", "Escoliose", false), test("instabilidade", "Instabilidade em prono", "Instabilidade lombar", false)] },
  { id: "ombro", label: "Ombro", tests: [test("neer", "Neer", "Impacto subacromial"), test("hawkins", "Hawkins-Kennedy", "Impacto subacromial"), test("jobe", "Jobe", "Supraespinal"), test("gerber", "Gerber", "Subescapular"), test("speed", "Speed", "Cabeça longa do bíceps"), test("apreensao", "Apreensão", "Instabilidade anterior")] },
  { id: "quadril", label: "Quadril e sacroilíaca", tests: [test("thomas", "Thomas", "Flexores do quadril"), test("ober", "Ober", "Trato iliotibial"), test("trendelenburg", "Trendelenburg", "Glúteo médio"), test("faber", "Patrick (Faber)", "Quadril e sacroilíaca"), test("fadir", "Fadir", "Impacto do quadril"), test("thigh_thrust", "Thigh thrust", "Sacroilíaca")] },
  { id: "joelho", label: "Joelho", tests: [test("lachman", "Lachman", "Cruzado anterior"), test("gaveta_post", "Gaveta posterior", "Cruzado posterior"), test("valgo", "Estresse em valgo", "Colateral medial"), test("varo", "Estresse em varo", "Colateral lateral"), test("mcmurray", "McMurray", "Meniscos"), test("patelar", "Compressão patelar", "Dor femoropatelar")] },
  { id: "tornozelo", label: "Tornozelo", tests: [test("gaveta_torn", "Gaveta anterior", "Ligamento talofibular anterior"), test("inclinacao", "Inclinação talar", "Ligamento calcaneofibular"), test("thompson", "Thompson", "Tendão de Aquiles")] },
  { id: "equilibrio", label: "Equilíbrio", tests: [test("romberg", "Romberg", "Propriocepção", false)] },
];
/** Testes funcionais. `up`: maior é melhor. */
export const FUNC: (Row & { unit: string; up: boolean; hint: string })[] = [
  { id: "sentar", label: "Sentar e levantar (30 s)", unit: "vezes", up: true, hint: "Quantas vezes completas, sem apoio" },
  { id: "unipodal", label: "Apoio em uma perna", both: true, unit: "s", up: true, hint: "Segundos, até o limite usado no teste" },
  { id: "prancha", label: "Prancha ventral", unit: "s", up: true, hint: "Segundos sem perder o alinhamento" },
  { id: "ponte", label: "Ponte em uma perna", both: true, unit: "s", up: true, hint: "Segundos sem a pelve cair" },
  { id: "tug", label: "Levantar e caminhar (TUG)", unit: "s", up: false, hint: "Segundos para 3 m, ida e volta" },
];
export const SQUAT: Opts = [["ok", "Boa execução"], ["valgo", "Joelhos para dentro"], ["tronco", "Tronco muito à frente"], ["calcanhar", "Calcanhares sobem"], ["desvio", "Desvia para um lado"], ["dor", "Com dor"]];
export const PROGNOSIS: Opts = [["favoravel", "Favorável"], ["cautela", "Favorável com cautela"], ["reservado", "Reservado"]];
export const FREQUENCY: Opts = [["1", "1 vez por semana"], ["2", "2 vezes por semana"], ["3", "3 vezes por semana"], ["outra", "Outra"]];
export const AVOID: Opts = [["flexao", "Flexão da coluna"], ["extensao", "Extensão da coluna"], ["rotacao", "Rotação da coluna"], ["impacto", "Impacto"], ["carga", "Carga alta"], ["overhead", "Carga acima da cabeça"], ["agachamento", "Agachamento profundo"], ["inversao", "Posições invertidas"], ["prono", "Deitar de barriga para baixo"], ["supino", "Muito tempo de barriga para cima"], ["apneia", "Prender a respiração"], ["latex", "Faixas de látex"]];
export const REEVAL = [30, 45, 60, 90, 120, 180];

export const STEPS = [
  ["queixa", "Queixa e histórico", "Início, causa, o que piora e melhora, impacto no dia, lesões, exames e tratamentos"],
  ["dor", "Dor", "Nota de 0 a 10, mapa do corpo, tipo de dor e irradiação"],
  ["alerta", "Segurança e medidas", "Sinais de alerta, pressão, batimentos, peso, altura e IMC"],
  ["postura", "Postura e marcha", "Cabeça aos pés, vistas de frente, lado e costas, e o caminhar"],
  ["mobilidade", "Mobilidade e flexibilidade", "Visão geral, graus de cada articulação dos dois lados e encurtamentos"],
  ["forca", "Força e neurológico", "Visão geral, força de 0 a 5 por músculo e lado, sensibilidade e reflexos"],
  ["respiracao", "Respiração, core e assoalho pélvico", "Padrão respiratório, ativação do core, diástase e queixas pélvicas"],
  ["testes", "Testes por região", "Coluna, ombro, quadril, joelho e tornozelo, com o lado positivo"],
  ["funcional", "Testes funcionais", "Agachamento, sentar e levantar, apoio em uma perna, prancha e equilíbrio"],
  ["diagnostico", "Diagnóstico e prognóstico", "Diagnóstico fisioterapêutico, evolução esperada e encaminhamento"],
  ["plano", "Metas e plano", "Metas com prazo, frequência, aparelhos, o que evitar, cuidados e critério de alta"],
  ["assinar", "Revisar e assinar", "Resumo completo, comparação e assinatura com CREFITO"],
] as const;
export type AssessmentStep = typeof STEPS[number][0];

/** Mesmo critério de public.sign_assessment. */
export function assessmentError(step: AssessmentStep, d: AssessmentData): string | null {
  const has = (s?: string) => (s ?? "").trim().length >= 2;
  if (step === "queixa" && !has(d.chief)) return "Preencha a queixa principal.";
  if (step === "dor" && typeof d.pain !== "number") return "Marque a dor de 0 a 10.";
  if (step === "assinar" && d.flags?.some((x) => FLAGS_URGENT.includes(x)) && !has(d.flags_notes) && !has(d.referral)) return "Há sinal de alerta marcado. Escreva a conduta em Segurança e medidas ou o encaminhamento.";
  if (step === "diagnostico" && !has(d.diagnosis)) return "Preencha o diagnóstico fisioterapêutico.";
  return null;
}

const names = (opts: Opts, v?: string[]) => (v ?? []).map((x) => label(opts, x)).join(", ");
export const regionsText = (r?: RegionAnswer[]) => (r ?? []).map((x) => `${regionLabel(x.id)}${x.side ? ` (${SIDE_LABEL[x.side].toLowerCase()})` : ""}${x.intensity != null ? ` ${x.intensity}/10` : ""}`).join(", ");

/** Primeira avaliação: aproveita o que já foi respondido, para a Sara só conferir. */
export function startFrom({ last, legacy, intake }: { last?: AssessmentData; legacy?: Anamnesis | null; intake?: IntakeAnswers }): AssessmentData {
  // Reavaliação: mantém histórico e plano; o que é medido no corpo começa em branco.
  if (last) {
    const { onset, mechanism, worse, better, impact, story, treatments, exams, family, routine, prognosis, prognosis_notes, goal_short, goal_mid, goal_long, sessions, discharge, referral } = last;
    const vitals = last.vitals?.altura ? { altura: last.vitals.altura } : undefined;
    const { chief, injuries, conditions, medications, goals, clearance, clearance_notes, diagnosis, frequency, equipment, avoid, avoid_notes, care, plan_notes, student_goal, reeval_days } = last;
    return { onset, mechanism, worse, better, impact, story, treatments, exams, family, routine, prognosis, prognosis_notes, goal_short, goal_mid, goal_long, sessions, discharge, referral, vitals, chief, injuries, conditions, medications, goals, clearance, clearance_notes, diagnosis, frequency, equipment, avoid, avoid_notes, care, plan_notes, student_goal, reeval_days };
  }
  if (legacy) return {
    chief: legacy.chief_complaint ?? "", injuries: legacy.injuries ?? "", conditions: legacy.conditions ?? "", medications: legacy.medications ?? "", goals: legacy.goals ?? "",
    clearance: legacy.medical_clearance ? "sim" : undefined, clearance_notes: legacy.clearance_notes ?? "", pain: legacy.pain_level ?? undefined, pain_map: legacy.pain_map ?? [],
    posture_notes: legacy.posture_notes ?? "", student_goal: legacy.student_goal_note ?? "", reeval_days: legacy.reevaluation_days,
  };
  if (!intake) return {};
  const h = intake.history ?? {}, yes = (k: string, t: string) => h[k]?.answer === "sim" ? (h[k]?.detail ? `${t}: ${h[k]!.detail}` : t) : "";
  const regions = intake.no_pain ? [] : (intake.regions ?? []);
  const known = (opts: Opts, v?: string[]) => (intake.no_pain ? [] : (v ?? []).filter((x) => x !== "nada" && x !== "outros" && opts.some(([k]) => k === x)));
  return {
    onset: intake.no_pain ? undefined : intake.duration, worse: known(WORSE, intake.worse), better: known(BETTER, intake.better),
    treatments: yes("fisio", "Fisioterapia"),
    exams: (intake.exams ?? []).filter((x) => x !== "nenhuma").map((x) => (x === "outros" ? intake.exams_other : label(EXAMS, x))).filter(Boolean).join(", "),
    routine: intake.work ? label(WORK, intake.work) : "",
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
  const num = (v?: string) => { const n = Number((v ?? "").replace(",", ".")); return v && Number.isFinite(n) ? n : null; };
  const sides = (r: Row): [string, string][] => r.both ? [[`${r.id}.D`, ", direito"], [`${r.id}.E`, ", esquerdo"]] : [[r.id, ""]];
  /** Linhas por região, uma medida por lado. */
  const pairs = (group: string, regions: Region[], v: Record<string, string> | undefined, text: (x: string) => string, rank: (n: number, r: Row) => number | null) =>
    regions.flatMap((g) => g.rows.flatMap((r) => sides(r).map(([k, s]) => { const n = num(v?.[k]); return { key: `${group}.${k}`, group, label: `${g.label ? `${g.label}: ` : ""}${g.label ? r.label.toLowerCase() : r.label}${s}`, text: v?.[k] ? text(v[k]) : "", rank: n == null ? null : rank(n, r) }; })));
  const plain = (key: string, group: string, l: string, text: string, rank: number | null = null): Measure => ({ key, group, label: l, text, rank });
  const cm = d.floor_cm ? Number(d.floor_cm.replace(",", ".")) : NaN;
  return [
    plain("flags", "Segurança e medidas", "Sinais de alerta", names(FLAGS, d.flags)),
    ...VITALS.map(([k, l, u]) => plain(`vital.${k}`, "Segurança e medidas", l, d.vitals?.[k] ? `${d.vitals[k]} ${u}` : "")),
    plain("bmi", "Segurança e medidas", "IMC", bmi(d.vitals)),
    { key: "pain", group: "Dor", label: "Dor hoje", text: d.pain != null ? `${d.pain} de 10` : "", rank: d.pain != null ? -d.pain : null },
    ...POSTURE.map((p) => ({ key: `post.${p.id}`, group: "Postura", label: p.label, text: names(p.options, d.posture?.[p.id]), rank: null })),
    ...VIEWS.map((p) => plain(`view.${p.id}`, "Postura", p.label, names(p.options, d.views?.[p.id]))),
    plain("gait", "Postura", "Marcha", names(GAIT, d.gait)),
    ...lvl("Mobilidade e flexibilidade", MOBILITY, MOBILITY_LEVELS, d.mobility),
    ...pairs("Amplitude em graus", ROM, d.rom, (x) => `${x}°`, (n, r) => (r.ref == null ? null : -Math.abs(r.ref - n))),
    ...SHORT.map(([k, l]) => plain(`short.${k}`, "Encurtamentos", l, d.short?.[k] ? label(SIDES, d.short[k]) : "")),
    ...lvl("Força", STRENGTH, STRENGTH_LEVELS, d.strength),
    ...pairs("Força de 0 a 5", MMT, d.mmt, (x) => x, (n) => n),
    plain("sensation", "Neurológico", "Sensibilidade", [d.sensation ? label(SENSATION, d.sensation) : "", d.sensation_where].filter(Boolean).join(": ")),
    ...pairs("Neurológico", [{ id: "reflexo", label: "", rows: REFLEX }], d.reflex, (x) => `Reflexo ${label(REFLEX_GRADES, x)}`, () => null),
    { key: "balance", group: "Equilíbrio e respiração", label: "Equilíbrio", text: d.balance ? label(BALANCE, d.balance) : "", rank: d.balance ? Number(d.balance) : null },
    { key: "breathing", group: "Equilíbrio e respiração", label: "Respiração", text: d.breathing ? label(BREATHING, d.breathing) : "", rank: null },
    plain("core", "Equilíbrio e respiração", "Ativação do core", d.core ? label(CORE_CONTROL, d.core) : "", num(d.core)),
    plain("diastasis", "Equilíbrio e respiração", "Diástase abdominal", d.diastasis ? `${d.diastasis} cm` : "", d.diastasis ? -(num(d.diastasis) ?? 0) : null),
    plain("pelvic", "Equilíbrio e respiração", "Assoalho pélvico", names(PELVIC_SIGNS, d.pelvic)),
    ...TEST_REGIONS.flatMap((g) => g.tests.map((t) => { const v = d.tests?.[t.id]; return plain(`test.${t.id}`, "Testes", t.label, v ? TEST_TEXT[v] ?? v : "", v ? (v === "neg" ? 2 : v === "A" ? 0 : 1) : null); })),
    plain("squat", "Testes funcionais", "Agachamento", names(SQUAT, d.squat)),
    ...FUNC.flatMap((r) => sides(r).map(([k, s]) => { const v = d.func?.[k], n = num(v); return plain(`func.${k}`, "Testes funcionais", `${r.label}${s}`, v ? `${v} ${r.unit}` : "", n == null ? null : r.up ? n : -n); })),
    { key: "floor", group: "Testes funcionais", label: "Dedos ao chão", text: d.floor_cm ? `${d.floor_cm} cm` : "", rank: Number.isFinite(cm) ? -cm : null },
  ];
}
/** Campos opcionais: só aparecem quando preenchidos. */
const some = (rows: [string, string | undefined][]) => rows.filter((r): r is [string, string] => !!r[1]?.trim());
/** Plano e textos, para o resumo. */
export function planOf(d: AssessmentData): [string, string][] {
  return [
    ["Diagnóstico fisioterapêutico", d.diagnosis ?? ""],
    ...some([["Prognóstico", [label(PROGNOSIS, d.prognosis), d.prognosis_notes].filter(Boolean).join(". ")], ["Encaminhamento", d.referral],
      ["Meta em 30 dias", d.goal_short], ["Meta em 90 dias", d.goal_mid], ["Meta em 6 meses", d.goal_long], ["Sessões previstas", d.sessions]]),
    ["Frequência", label(FREQUENCY, d.frequency)], ["Aparelhos", (d.equipment ?? []).join(", ")],
    ["Exercícios a evitar", [names(AVOID, d.avoid), d.avoid_notes].filter(Boolean).join(". ")],
    ["Cuidados", d.care ?? ""], ["Condutas e progressão", d.plan_notes ?? ""], ["Objetivo que o aluno vê", d.student_goal ?? ""],
    ...some([["Critério de alta", d.discharge]]),
  ];
}
export function historyOf(d: AssessmentData): [string, string][] {
  return [
    ["Queixa principal", d.chief ?? ""],
    ...some([["Início dos sintomas", label(DURATION, d.onset)], ["Como começou", label(MECHANISM, d.mechanism)], ["História da queixa", d.story], ["O que piora", names(WORSE, d.worse)], ["O que melhora", names(BETTER, d.better)],
      ["Dificulta no dia a dia", names(IMPACT, d.impact)], ["Tratamentos anteriores", d.treatments], ["Exames", d.exams], ["Histórico familiar", d.family], ["Trabalho e rotina", d.routine],
      ["Tipo de dor", names(PAIN_KIND, d.pain_kind)], ["Dor no pior e no melhor momento", [d.pain_worst && `Pior ${d.pain_worst}`, d.pain_best && `Melhor ${d.pain_best}`].filter(Boolean).join(", ")], ["Irradiação", d.irradiates], ["Observações de segurança", d.flags_notes]]),
    ["Lesões e cirurgias", d.injuries ?? ""], ["Condições de saúde", d.conditions ?? ""], ["Medicamentos", d.medications ?? ""], ["Objetivos", d.goals ?? ""],
    ["Liberação médica", [d.clearance === "sim" ? "Sim" : d.clearance === "nao" ? "Não" : "", d.clearance_notes].filter(Boolean).join(". ")],
    ["Regiões de dor", regionsText(d.pain_map)],
  ];
}
