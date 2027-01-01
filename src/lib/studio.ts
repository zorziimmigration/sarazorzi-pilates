import type { Tone } from "@/components/ui";
import { addDays, hhmm, shortDate } from "@/lib/format";

// Regras e textos compartilhados: status das aulas (cores do documento da Sara), reposições, calendário e serviços.

export type Booking = {
  id: string; class_date: string; start_time: string; status: string; is_makeup?: boolean | null; cancel_kind?: string | null;
  schedule_id?: string | null; original_date?: string | null; original_time?: string | null; canceled_at?: string | null;
};
export const isCanceled = (status: string) => status === "cancelado" || status === "cancelado_tarde";

/** Verde presença, vermelho falta sem aviso, amarelo falta avisada, azul reposição, cinza a realizar. */
export function bookingStatus(b: Pick<Booking, "status" | "is_makeup" | "cancel_kind">): { tone: Tone; label: string } {
  switch (b.status) {
    case "presente": return { tone: "presenca", label: b.is_makeup ? "Presente · reposição" : "Presente" };
    case "reposicao": return { tone: "reposicao", label: "Reposição feita" };
    case "falta": return { tone: "falta", label: "Falta sem aviso" };
    case "cancelado_tarde": return { tone: "avisada", label: "Avisou fora do prazo" };
    case "cancelado":
      if (b.cancel_kind === "aviso") return { tone: "avisada", label: "Falta avisada" };
      if (b.cancel_kind === "fechamento") return { tone: "neutral", label: "Estúdio fechado" };
      return { tone: "neutral", label: "Cancelada" };
    default: return b.is_makeup ? { tone: "reposicao", label: "Reposição" } : { tone: "futura", label: "A realizar" };
  }
}
/** Classe de fundo sólido do status, para pontos e barras. */
export const STATUS_BG: Partial<Record<Tone, string>> = {
  presenca: "bg-st-presenca", falta: "bg-st-falta", avisada: "bg-st-avisada", reposicao: "bg-st-reposicao", futura: "bg-st-futura", neutral: "bg-line",
};
export const STATUS_LEGEND: { tone: Tone; label: string }[] = [
  { tone: "presenca", label: "Presença" }, { tone: "falta", label: "Falta sem aviso" }, { tone: "avisada", label: "Falta avisada" },
  { tone: "reposicao", label: "Reposição" }, { tone: "futura", label: "A realizar" },
];

export type Credit = {
  id: string; source_date: string | null; reason: string; expires_on: string | null; used_booking_id: string | null; note: string | null; created_at: string;
  used?: { class_date: string; start_time: string; status: string } | null;
};
export const CREDIT_SELECT = "id, source_date, reason, expires_on, used_booking_id, note, created_at, used:bookings!makeup_credits_used_booking_id_fkey(class_date, start_time, status)";
export function creditStatus(c: Credit, today: string): { key: "disponivel" | "pendente" | "utilizada" | "vencida"; tone: Tone; label: string } {
  if (c.used_booking_id) {
    const waiting = c.used && (c.used.status === "agendado" || c.used.status === "confirmado") && c.used.class_date >= today;
    return waiting ? { key: "pendente", tone: "reposicao", label: "Agendada" } : { key: "utilizada", tone: "presenca", label: "Utilizada" };
  }
  if (c.expires_on && c.expires_on < today) return { key: "vencida", tone: "falta", label: "Vencida" };
  return { key: "disponivel", tone: "gold", label: "Disponível" };
}
export function creditOrigin(c: Credit) {
  if (c.reason === "manual") return c.note || "Concedida pelo estúdio";
  return `${c.reason === "fechamento" ? "Estúdio fechado em" : "Aula de"} ${c.source_date ? shortDate(c.source_date) : "—"}`;
}

/** Dia da emenda: sexta depois de feriado na quinta, segunda antes de feriado na terça. */
export function bridgeOf(kind: string, starts: string, ends: string): string | null {
  if (!["nacional", "estadual", "municipal"].includes(kind)) return null;
  const wd = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay();
  return wd(ends) === 4 ? addDays(ends, 1) : wd(starts) === 2 ? addDays(starts, -1) : null;
}
export type Closure = { id: string; title: string; kind: string; starts_on: string; ends_on: string; blocks: boolean; gives_makeup: boolean; note: string | null };
export const CLOSURE_KINDS: Record<string, { label: string; dot: string; tone: Tone }> = {
  nacional: { label: "Feriado nacional", dot: "bg-brand-deep", tone: "brand" },
  estadual: { label: "Feriado estadual", dot: "bg-brand", tone: "brand" },
  municipal: { label: "Feriado municipal", dot: "bg-gold", tone: "gold" },
  emenda: { label: "Emenda", dot: "bg-sv-miofascial", tone: "miofascial" },
  ferias: { label: "Férias coletivas", dot: "bg-ok", tone: "ok" },
  evento: { label: "Evento ou compromisso", dot: "bg-st-futura", tone: "futura" },
};
export const closureDates = (c: Pick<Closure, "starts_on" | "ends_on">) =>
  c.ends_on > c.starts_on ? `${shortDate(c.starts_on).slice(0, 5)} a ${shortDate(c.ends_on)}` : shortDate(c.starts_on);

export type Service = { id: string; name: string; description: string | null; cta: string | null; kind: string; color: string; duration_min: number | null; price_cents: number | null; bookable: boolean; active: boolean; sort: number };
export const SERVICE_COLORS: Record<string, { label: string; bg: string; soft: string; text: string }> = {
  azul: { label: "Azul", bg: "bg-sv-pilates", soft: "bg-sv-pilates/12", text: "text-[#2a5589]" },
  dourado: { label: "Dourado", bg: "bg-sv-fisio", soft: "bg-sv-fisio/18", text: "text-[#76591a]" },
  ameixa: { label: "Ameixa", bg: "bg-sv-miofascial", soft: "bg-sv-miofascial/14", text: "text-[#694569]" },
  verde: { label: "Verde", bg: "bg-[#3b7f78]", soft: "bg-[#3b7f78]/14", text: "text-[#28605a]" },
  cobre: { label: "Cobre", bg: "bg-[#a8623f]", soft: "bg-[#a8623f]/14", text: "text-[#83462a]" },
  grafite: { label: "Grafite", bg: "bg-[#4d5b6e]", soft: "bg-[#4d5b6e]/14", text: "text-[#3d4959]" },
};
export const serviceColor = (c: string) => SERVICE_COLORS[c] ?? SERVICE_COLORS.azul;
export const REQUEST_STATUS: Record<string, { tone: Tone; label: string }> = {
  pendente: { tone: "gold", label: "Aguardando resposta" }, confirmado: { tone: "ok", label: "Confirmado" }, recusado: { tone: "neutral", label: "Não disponível" },
  concluido: { tone: "presenca", label: "Concluído" }, cancelado: { tone: "neutral", label: "Cancelado" },
};

export const ANNOUNCEMENT_KINDS: Record<string, string> = {
  aviso: "Aviso", horario: "Mudança de horário", feriado: "Feriado ou emenda", ferias: "Férias coletivas", reajuste: "Reajuste", evento: "Evento", novidade: "Novidade",
};
export const PAY_STATUS: Record<string, { tone: Tone; label: string }> = {
  pago: { tone: "ok", label: "Pago" }, pendente: { tone: "gold", label: "Pendente" }, atrasado: { tone: "danger", label: "Em atraso" },
};
export const PAY_METHOD: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", transferencia: "Transferência", cartao: "Cartão", outro: "Outro" };

export const WEEKDAYS = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const hourLabel = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;
/** Horário de funcionamento a partir dos horários abertos: "Segunda a sexta", "7h às 11h e 14h às 19h". */
export function openingHours(slots: { weekday: number; start_time: string }[]): { days: string; hours: string }[] {
  const perDay = [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
    const ranges: [number, number][] = [];
    slots.filter((s) => s.weekday === weekday).map((s) => Number(s.start_time.slice(0, 2)) * 60 + Number(s.start_time.slice(3, 5))).sort((a, b) => a - b)
      .forEach((m) => { const last = ranges[ranges.length - 1]; if (last && m <= last[1]) last[1] = m + 60; else ranges.push([m, m + 60]); });
    return { weekday, hours: ranges.map(([a, b]) => `${hourLabel(a)} às ${hourLabel(b)}`).join(" e ") };
  }).filter((d) => d.hours);
  const groups: { from: number; to: number; hours: string }[] = [];
  perDay.forEach((d) => { const g = groups[groups.length - 1]; if (g && g.hours === d.hours && g.to === d.weekday - 1) g.to = d.weekday; else groups.push({ from: d.weekday, to: d.weekday, hours: d.hours }); });
  return groups.map((g) => ({ days: g.from === g.to ? WEEKDAYS[g.from] : `${WEEKDAYS[g.from]} a ${WEEKDAYS[g.to].toLowerCase()}`, hours: g.hours }));
}

export type Growth = { code: string | null; note: string | null; review_url: string | null; milestone: number; ask_review: boolean };
export type Trial = { id: string; name: string; phone: string; period: string; days: number[]; experience: string | null; status: string; created_at: string; referrer: { id: string; full_name: string | null; email: string } | null };
export const TRIAL_STATUS: Record<string, { tone: Tone; label: string }> = {
  novo: { tone: "gold", label: "Novo" }, contato: { tone: "brand", label: "Em contato" }, marcada: { tone: "reposicao", label: "Aula marcada" },
  aluno: { tone: "ok", label: "Virou aluno" }, encerrado: { tone: "neutral", label: "Encerrado" },
};
export const TRIAL_PERIOD: Record<string, string> = { manha: "Manhã", tarde: "Tarde", tanto_faz: "Qualquer período" };

export const scheduleLabel = (s: { weekday: number; start_time: string }) => `${WEEKDAYS[s.weekday]} às ${hhmm(s.start_time)}`;
export const dateTimeBR = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(",", " às");
export const mapsLink = (address?: string | null, url?: string | null) => url || (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null);
export const CLIENT_STATUS: [string, string][] = [["convidado", "Convidado"], ["experimental", "Experimental"], ["ativo", "Ativo"], ["pausado", "Pausado"], ["inativo", "Inativo"], ["cancelado", "Contrato encerrado"]];
