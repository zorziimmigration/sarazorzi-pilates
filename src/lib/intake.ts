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
  activity?: string; sleep?: string; smoker?: string; work?: string; clearance?: string; clearance_note?: string;
  effort?: string[]; allergies?: string[]; allergies_other?: string; implants?: string[]; implants_other?: string; pelvic?: string;
  better?: string[]; better_other?: string; worse?: string[]; worse_other?: string;
  exams?: string[]; exams_other?: string; doctor?: string; doctor_name?: string;
  body?: "F" | "M";
};
export type Intake = {
  id: string; client_id: string; status: "draft" | "completed"; answers: IntakeAnswers; consent: boolean;
  physio_notes: string | null; created_at: string; completed_at: string | null; requested_by: string | null;
  signer_name: string | null; is_guardian: boolean; signature: string | null; signed_at: string | null;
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
/** Sinais ao fazer esforço. Qualquer um deles vira alerta para a Sara. */
export const EFFORT = [["dor_peito", "Dor no peito"], ["falta_ar", "Falta de ar"], ["tontura", "Tontura"], ["desmaio", "Desmaio"], ["nenhuma", "Nenhum desses"]] as const;
export const ALLERGIES = [["latex", "Látex (faixas elásticas)"], ["medicamento", "Medicamento"], ["alimento", "Alimento"], ["pele", "Cremes ou óleos"], ["outros", "Outra"], ["nenhuma", "Nenhuma"]] as const;
export const IMPLANTS = [["protese", "Prótese"], ["pino_placa", "Pino, placa ou parafuso"], ["marca_passo", "Marca-passo"], ["outros", "Outro"], ["nenhuma", "Nenhum"]] as const;
export const PELVIC = [["nao", "Não"], ["sim", "Sim"], ["prefiro", "Prefiro não responder"]] as const;
export const BETTER = [["repouso", "Repouso"], ["movimento", "Movimentar"], ["alongar", "Alongar"], ["calor", "Calor"], ["gelo", "Gelo"], ["massagem", "Massagem"], ["remedio", "Remédio"], ["nada", "Nada melhora"], ["outros", "Outro"]] as const;
export const WORSE = [["sentado", "Ficar sentado"], ["em_pe", "Ficar em pé"], ["esforco", "Esforço ou peso"], ["movimento", "Alguns movimentos"], ["repetitivo", "Repetir movimentos"], ["frio", "Frio"], ["estresse", "Estresse"], ["nada", "Nada específico"], ["outros", "Outro"]] as const;
export const EXAMS = [["raio_x", "Raio X"], ["ressonancia", "Ressonância"], ["tomografia", "Tomografia"], ["ultrassom", "Ultrassom"], ["densitometria", "Densitometria óssea"], ["sangue", "Exame de sangue"], ["outros", "Outro"], ["nenhuma", "Nenhum recente"]] as const;
export const DOCTOR = [["nao", "Não"], ["sim", "Sim"]] as const;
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
export type StepId = "regioes" | "intensidade" | "quando" | "sintomas" | "melhora" | "atividade" | "saude" | "alergias" | "habitos" | "historico" | "historico2" | "exames" | "objetivos" | "revisao";
export function stepsFor(a: IntakeAnswers): StepId[] {
  return ["regioes", ...(a.no_pain ? [] : ["intensidade", "quando", "sintomas", "melhora"] as const), "atividade", "saude", "alergias", "habitos", "historico", "historico2", "exames", "objetivos", "revisao"];
}
/** Histórico em duas etapas curtas. */
export const HISTORY_STEPS = { historico: HISTORY.slice(0, 6), historico2: HISTORY.slice(6) };

/** Mesmo critério de public.intake_error e public.intake_extra_error no banco. Retorna mensagem ou null. */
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
    case "melhora":
      if (!a.better?.length || !a.worse?.length) return "Marque o que melhora e o que piora a dor.";
      if (a.better.includes("outros") && !txt(a.better_other)) return "Descreva o que melhora a dor.";
      if (a.worse.includes("outros") && !txt(a.worse_other)) return "Descreva o que piora a dor.";
      return null;
    case "atividade":
      if (!a.clearance) return "Informe se você pode praticar atividade física.";
      return a.effort?.length ? null : "Marque o que você sente ao fazer esforço (ou \"Nenhum desses\").";
    case "saude":
      if (!a.conditions?.length) return "Marque suas condições de saúde (ou \"Nenhuma\").";
      if (a.conditions.includes("outros") && !txt(a.conditions_other)) return "Descreva as outras condições de saúde.";
      return null;
    case "alergias":
      if (!a.allergies?.length) return "Marque suas alergias (ou \"Nenhuma\").";
      if (a.allergies.includes("outros") && !txt(a.allergies_other)) return "Descreva a alergia.";
      if (!a.implants?.length) return "Informe se tem prótese, pino, placa ou marca-passo (ou \"Nenhum\").";
      if (a.implants.includes("outros") && !txt(a.implants_other)) return "Descreva o implante.";
      return a.pelvic ? null : "Responda ou marque \"Prefiro não responder\".";
    case "habitos":
      return a.activity && a.sleep && a.smoker && a.work ? null : "Responda as perguntas sobre seus hábitos.";
    case "historico":
    case "historico2":
      return HISTORY_STEPS[step].every(([k]) => a.history?.[k]?.answer) ? null : "Responda todas as perguntas do histórico de saúde.";
    case "exames":
      if (!a.exams?.length) return "Marque seus exames recentes (ou \"Nenhum recente\").";
      if (a.exams.includes("outros") && !txt(a.exams_other)) return "Descreva o exame.";
      return a.doctor ? null : "Informe se algum médico acompanha você.";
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

export type IntakeRow = Pick<Intake, "client_id" | "status" | "created_at" | "completed_at" | "signed_at"> & { reminded_at?: string | null };
export type IntakeState = { key: "ok" | "again" | "started" | "none"; on: string | null; signed: boolean; since: string | null; reminded: string | null };
/** Situação da anamnese do aluno. Vale a mais recente: uma reavaliação pedida volta a ficar pendente. */
export function intakeState(rows: IntakeRow[]): IntakeState {
  const list = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)), done = list.find((r) => r.status === "completed");
  const on = done ? isoDay(done.completed_at ?? done.created_at) : null;
  const wait = list[0]?.status === "draft" ? list[0] : null;
  return { since: wait ? isoDay(wait.created_at) : null, reminded: wait?.reminded_at ? isoDay(wait.reminded_at) : null, key: !list.length ? "none" : list[0].status === "completed" ? "ok" : done ? "again" : "started", on, signed: !!done?.signed_at };
}
export const isoDay = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(ts));

/** Declaração que acompanha a assinatura do aluno. */
export const INTAKE_STATEMENT = "Declaro que as informações acima são verdadeiras e que avisarei a Sara se algo mudar na minha saúde.";

/** Remove respostas que não se aplicam (ex.: "não sinto dores"). */
export function cleanAnswers(a: IntakeAnswers): IntakeAnswers {
  if (!a.no_pain) return a;
  const { regions: _r, other_region: _o, when: _w, when_other: _wo, duration: _d, symptoms: _s, symptoms_other: _so, better: _b, better_other: _bo, worse: _p, worse_other: _po, ...rest } = a;
  void _r; void _o; void _w; void _wo; void _d; void _s; void _so; void _b; void _bo; void _p; void _po;
  return rest;
}

/** Pontos que a Sara precisa ver antes da aula. Autodeclarados: não são diagnóstico. */
export function risksOf(a: IntakeAnswers): string[] {
  const has = (l: string[] | undefined, k: string) => !!l?.includes(k);
  return [
    ...EFFORT.filter(([k]) => k !== "nenhuma" && has(a.effort, k)).map(([, l]) => `${l} ao fazer esforço`),
    a.clearance === "nao" ? "Sem liberação médica" : a.clearance === "nao_sei" ? "Liberação médica não confirmada" : "",
    has(a.implants, "marca_passo") ? "Usa marca-passo" : "",
    has(a.conditions, "cardiaco") ? "Problema cardíaco" : "",
    has(a.allergies, "latex") ? "Alergia a látex" : "",
    a.history?.gestante?.answer === "sim" ? "Gestante ou parto no último ano" : "",
    a.history?.restricao?.answer === "sim" ? `Restrição médica${a.history.restricao.detail ? `: ${a.history.restricao.detail}` : ""}` : "",
  ].filter(Boolean);
}
