const TZ = "America/Sao_Paulo";

export const brl = (cents: number | null | undefined) =>
  ((cents ?? 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Data de hoje (YYYY-MM-DD) no fuso de São Paulo */
export function todayISO(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}
export function nowHHMM(d = new Date()) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}
export function addDays(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Segunda-feira da semana da data */
export function mondayOf(iso: string) {
  const d = new Date(iso + "T12:00:00Z");
  const dow = d.getUTCDay() || 7;
  return addDays(iso, 1 - dow);
}
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...o }).format(new Date(iso + "T12:00:00Z"));
export const longDate = (iso: string) => {
  const s = fmt(iso, { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** Data para listas, sem o "-feira": "Terça, 29 de dezembro". */
export const listDate = (iso: string) => longDate(iso).replace("-feira", "");
/** Telefone brasileiro para leitura: (11) 99999-0000. Outros formatos ficam como foram digitados. */
export const phoneBR = (v?: string | null) => {
  const d = (v ?? "").replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  return /^\d{10,11}$/.test(d) ? d.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") : v ?? "";
};
export const shortDate = (iso: string) => fmt(iso, { day: "2-digit", month: "2-digit", year: "numeric" });
export const weekdayShort = (iso: string) => fmt(iso, { weekday: "short" }).replace(".", "");
export const dayNum = (iso: string) => fmt(iso, { day: "numeric" });
export const monthYear = (iso: string) => fmt(iso, { month: "long", year: "numeric" });
export const hhmm = (t: string) => t.slice(0, 5);
export function endTime(t: string, minutes = 50) {
  const [h, m] = t.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
export function greeting(d = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(d));
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}
export const firstName = (n?: string | null) => (n ?? "").trim().split(/\s+/)[0] || "";

export const ERROR_MESSAGES: Record<string, string> = {
  ANAMNESE_PENDENTE: "Conclua a mini anamnese antes de agendar. Abra o app de novo para preenchê-la.",
  CAPACIDADE_OCUPADA: "Existem aulas reservadas. Resolva os agendamentos antes de reduzir a capacidade ou bloquear o horário.",
  CHAVE_INVALIDA: "Esta tentativa de reserva não é mais válida. Tente novamente.",
  TERMO_PENDENTE: "Leia e assine o contrato antes de agendar.",
  TERMO_INCOMPLETO: "Revise os trechos marcados com [PREENCHER] e [CONFIRMAR] antes de publicar.",
  TERMO_ATUALIZADO: "O contrato ou os valores acabaram de mudar. Leia de novo antes de assinar.",
  ESCOLHA_PLANO: "Escolha o seu plano antes de assinar o contrato.",
  PLANO_ATUALIZADO: "Os valores acabaram de mudar. Confira e escolha de novo.",
  PLANO_FECHADO: "Seu contrato já foi assinado. Para trocar de plano, fale com a Sara.",
  CPF_INVALIDO: "Confira o CPF: os números não conferem.",
  ASSINATURA_INCOMPLETA: "Preencha o nome completo e assine no quadro.",
  SEM_REPOSICAO: "Você já usou as aulas do seu plano nesta semana e não tem reposição disponível. Para trocar de horário, remarque uma aula.",
  REPOSICAO_PRAZO: "Essa data passa do prazo para esta aula. Escolha um dia mais próximo.",
  REMARCAR_PRAZO: "O prazo para remarcar esta aula já passou.",
  NAO_RESTAURAVEL: "Não foi possível desfazer: a vaga foi ocupada ou a reposição já foi usada.",
  PEDIDO_ABERTO: "Você já tem um pedido deste serviço aguardando resposta.",
  CREFITO_PENDENTE: "Informe o CREFITO antes de abrir a página. O conselho exige o número em toda divulgação.",
  LINK_GOOGLE: "Use o link de avaliação copiado do Perfil da Empresa no Google.",
  LOTADO: "Esse horário acabou de lotar. Escolha outro horário.",
  DUPLICADO: "Você já tem uma aula nesse horário.",
  HORARIO_FECHADO: "Esse horário está fechado para novos agendamentos.",
  INDISPONIVEL: "Esse horário não está disponível.",
  ANTECEDENCIA: "Esse horário está muito próximo. Escolha um horário mais adiante.",
  HORIZONTE: "Ainda não é possível reservar para essa data.",
  LIMITE_ALUNO: "Você atingiu o limite de aulas agendadas.",
  CHECKIN_FECHADO: "Esta aula já começou ou mudou de horário. Atualize a página.",
  SEM_AUTORIZACAO: "O aluno ainda não autorizou as fotos, ou retirou a autorização.",
  JA_PAGO: "Esta mensalidade já está paga.",
  MUITOS_AVISOS: "Você já avisou várias vezes hoje. Fale com a Sara pelo WhatsApp.",
  ACESSO_NEGADO: "Você não tem permissão para essa ação.",
};
export function friendlyError(msg?: string) {
  if (!msg) return "Algo deu errado. Tente novamente.";
  const key = Object.keys(ERROR_MESSAGES).find((k) => msg.includes(k));
  return key ? ERROR_MESSAGES[key] : "Não foi possível concluir. Verifique sua conexão e tente novamente.";
}
