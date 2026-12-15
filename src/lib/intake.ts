// Mini Anamnese Fisioterapêutica (preenchida pelo aluno). Sem diagnóstico automatizado.
export type Side = "D" | "E" | "A";
export type RegionAnswer = { id: string; side?: Side; intensity?: number };
export type HistoryAnswer = { answer?: "sim" | "nao" | "prefiro"; detail?: string };
export type IntakeAnswers = {
  no_pain?: boolean;
  regions?: RegionAnswer[];
  other_region?: string;
  when?: string[]; when_other?: string;
  duration?: string;
  symptoms?: string[]; symptoms_other?: string;
  history?: Record<string, HistoryAnswer>;
  goals?: string[]; goals_other?: string;
  conditions?: string[]; conditions_other?: string;
  activity?: string; sleep?: string; smoker?: string; work?: string; clearance?: string;
  body?: "F" | "M";
};
export type Intake = {
  id: string; client_id: string; status: "draft" | "completed"; answers: IntakeAnswers; consent: boolean;
  physio_notes: string | null; created_at: string; completed_at: string | null; requested_by: string | null;
};

export const REGIONS: { id: string; label: string; sided?: boolean }[] = [
  { id: "cabeca", label: "Cabeça" },
  { id: "pescoco", label: "Pescoço" },
  { id: "ombros", label: "Ombros", sided: true },
  { id: "bracos", label: "Braços", sided: true },
  { id: "cotovelos", label: "Cotovelos", sided: true },
  { id: "punhos_maos", label: "Punhos e mãos", sided: true },
  { id: "cervical", label: "Coluna cervical" },
  { id: "toracica", label: "Coluna torácica" },
  { id: "lombar", label: "Coluna lombar" },
  { id: "quadril", label: "Quadril", sided: true },
  { id: "gluteos", label: "Glúteos", sided: true },
  { id: "coxas", label: "Coxas", sided: true },
  { id: "joelhos", label: "Joelhos", sided: true },
  { id: "panturrilhas", label: "Panturrilhas", sided: true },
  { id: "tornozelos", label: "Tornozelos", sided: true },
  { id: "pes", label: "Pés", sided: true },
  { id: "outra", label: "Outra região" },
];
export const regionLabel = (id: string) => REGIONS.find((r) => r.id === id)?.label ?? id;
export const isSided = (id: string) => !!REGIONS.find((r) => r.id === id)?.sided;
export const SIDE_LABEL: Record<Side, string> = { D: "Direito", E: "Esquerdo", A: "Ambos" };

export const WHEN = [
  ["acordar", "Ao acordar"], ["caminhar", "Ao caminhar"], ["dormir", "Ao dormir"], ["sentado", "Ao permanecer sentado"],
  ["em_pe", "Ao permanecer em pé"], ["exercicios", "Ao realizar exercícios"], ["peso", "Ao levantar peso"],
  ["trabalho", "Durante o trabalho"], ["movimentos", "Durante determinados movimentos"], ["repouso", "Durante o repouso"],
  ["constante", "Constantemente"], ["esporadico", "Esporadicamente"], ["outros", "Outros"],
] as const;
export const DURATION = [
  ["lt_week", "Menos de uma semana"], ["to_month", "Até um mês"], ["1_3m", "De um a três meses"],
  ["3_6m", "De três a seis meses"], ["6_12m", "De seis meses a um ano"], ["gt_year", "Mais de um ano"],
] as const;
export const SYMPTOMS = [
  ["muscular", "Dor muscular"], ["articular", "Dor articular"], ["formigamento", "Formigamento"], ["dormencia", "Dormência"],
  ["queimacao", "Queimação"], ["pontadas", "Pontadas"], ["rigidez", "Rigidez"], ["fraqueza", "Fraqueza muscular"],
  ["inchaco", "Inchaço"], ["limitacao", "Limitação de movimento"], ["outros", "Outros"],
] as const;
export const HISTORY = [
  ["lesao", "Possui alguma lesão diagnosticada?"], ["hernia", "Possui hérnia de disco?"], ["cirurgia", "Já realizou alguma cirurgia?"],
  ["restricao", "Possui alguma restrição médica?"], ["acidente", "Sofreu algum acidente recentemente?"],
  ["dificuldade", "Possui dificuldade para realizar movimentos?"], ["fisio", "Já realizou tratamento fisioterapêutico?"],
  ["trauma", "Já sofreu algum trauma, fratura, entorse ou queda?"],
  ["mudanca", "Fez algo diferente recentemente (esporte novo, esforço, viagem, mudança de rotina)?"],
  ["medicamento", "Usa algum medicamento contínuo?"],
  ["gestante", "Está gestante ou teve parto no último ano?"],
] as const;
export const CONDITIONS = [
  ["hipertensao", "Pressão alta"], ["diabetes", "Diabetes"], ["cardiaco", "Problema cardíaco"], ["osteoporose", "Osteoporose / osteopenia"],
  ["artrose", "Artrose"], ["artrite", "Artrite / reumatismo"], ["fibromialgia", "Fibromialgia"], ["escoliose", "Escoliose"],
  ["labirintite", "Labirintite / tontura"], ["respiratorio", "Asma / problema respiratório"], ["tireoide", "Tireoide"],
  ["emocional", "Ansiedade / depressão"], ["varizes", "Varizes / circulação"], ["cancer", "Câncer (atual ou anterior)"],
  ["nenhuma", "Nenhuma"], ["outros", "Outras"],
] as const;
export const CLEARANCE = [["sim", "Sim, estou liberado(a)"], ["nao", "Não estou liberado(a)"], ["nao_sei", "Não sei / não consultei"]] as const;
export const ACTIVITY = [["sedentario", "Não pratico"], ["1_2", "1 a 2 vezes por semana"], ["3_mais", "3 ou mais vezes por semana"]] as const;
export const SLEEP = [["bom", "Durmo bem"], ["regular", "Regular"], ["ruim", "Durmo mal"]] as const;
export const SMOKER = [["nao", "Não fumo"], ["sim", "Fumo"], ["ex", "Ex-fumante"]] as const;
export const WORK = [["sentado", "Muito tempo sentado(a)"], ["em_pe", "Muito tempo em pé"], ["esforco", "Esforço físico / carga"], ["misto", "Misto"], ["nao", "Não trabalho / aposentado(a)"]] as const;
export const HISTORY_ANSWER = { sim: "Sim", nao: "Não", prefiro: "Prefiro informar à fisioterapeuta" } as const;
export const GOALS = [
  ["alivio", "Alívio de dores"], ["postura", "Melhora da postura"], ["reabilitacao", "Reabilitação física"],
  ["fortalecimento", "Fortalecimento muscular"], ["mobilidade", "Melhora da mobilidade"], ["flexibilidade", "Flexibilidade"],
  ["equilibrio", "Equilíbrio"], ["pos_operatorio", "Recuperação pós-operatória"], ["prevencao", "Prevenção de lesões"],
  ["qualidade", "Qualidade de vida"], ["outros", "Outros"],
] as const;
export const label = (list: readonly (readonly [string, string])[], id?: string) => list.find((x) => x[0] === id)?.[1] ?? id ?? "";

export const painBand = (n: number) => n === 0 ? "Sem dor" : n <= 3 ? "Dor leve" : n <= 6 ? "Dor moderada" : n <= 9 ? "Dor intensa" : "Pior dor imaginável";
// verde → amarelo → laranja → vermelho
export const painColor = (n: number) => `hsl(${Math.round(130 - n * 13)} 70% ${n >= 9 ? 45 : 48}%)`;

const txt = (s?: string, min = 2) => (s ?? "").trim().length >= min;

/** Etapas visíveis (perguntas condicionais). */
export function stepsFor(a: IntakeAnswers) {
  return a.no_pain ? ["regioes", "saude", "historico", "objetivos", "revisao"] as const
    : ["regioes", "intensidade", "quando", "sintomas", "saude", "historico", "objetivos", "revisao"] as const;
}
export type StepId = "regioes" | "intensidade" | "quando" | "sintomas" | "saude" | "historico" | "objetivos" | "revisao";

/** Mesmo critério de public.intake_error no banco. Retorna mensagem ou null. */
export function stepError(step: StepId, a: IntakeAnswers): string | null {
  const regions = a.regions ?? [];
  switch (step) {
    case "regioes":
      if (a.no_pain) return null;
      if (!regions.length) return 'Selecione onde sente dor ou marque "Não sinto dores".';
      if (regions.some((r) => isSided(r.id) && !r.side)) return "Informe o lado (direito, esquerdo ou ambos) de cada região.";
      if (regions.some((r) => r.id === "outra") && !txt(a.other_region, 3)) return "Descreva onde você sente dor ou desconforto.";
      return null;
    case "intensidade":
      return regions.some((r) => typeof r.intensity !== "number") ? "Informe a intensidade da dor de cada região." : null;
    case "quando":
      if (!a.when?.length) return "Informe quando sente dor.";
      if (a.when.includes("outros") && !txt(a.when_other)) return "Descreva quando sente dor.";
      if (!a.duration) return "Informe há quanto tempo sente os sintomas.";
      return null;
    case "sintomas":
      if (!a.symptoms?.length) return "Informe os sintomas.";
      if (a.symptoms.includes("outros") && !txt(a.symptoms_other)) return "Descreva os outros sintomas.";
      return null;
    case "saude":
      if (!a.conditions?.length) return "Marque suas condições de saúde (ou \"Nenhuma\").";
      if (a.conditions.includes("outros") && !txt(a.conditions_other)) return "Descreva as outras condições de saúde.";
      if (!a.clearance) return "Informe se está liberado(a) pelo médico para atividade física.";
      if (!a.activity || !a.sleep || !a.smoker || !a.work) return "Responda as perguntas sobre seus hábitos.";
      return null;
    case "historico":
      return HISTORY.every(([k]) => a.history?.[k]?.answer) ? null : "Responda todas as perguntas do histórico de saúde.";
    case "objetivos":
      if (!a.goals?.length) return "Escolha ao menos um objetivo.";
      if (a.goals.includes("outros") && !txt(a.goals_other)) return "Descreva o seu objetivo.";
      return null;
    default:
      return null;
  }
}
export const intakeError = (a: IntakeAnswers) => {
  for (const s of stepsFor(a)) { const e = stepError(s, a); if (e) return e; }
  return null;
};

/** Remove respostas que não se aplicam (ex.: "não sinto dores"). */
export function cleanAnswers(a: IntakeAnswers): IntakeAnswers {
  if (!a.no_pain) return a;
  const { regions: _r, other_region: _o, when: _w, when_other: _wo, duration: _d, symptoms: _s, symptoms_other: _so, ...rest } = a;
  void _r; void _o; void _w; void _wo; void _d; void _s; void _so;
  return rest;
}
