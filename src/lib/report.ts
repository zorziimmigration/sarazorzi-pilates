import { measuresOf, regionsText, type Assessment } from "@/lib/assessment";
import type { Evolution } from "@/lib/clinical";
import { VIEWS, type PostureLines, type PosturePhoto } from "@/lib/posture";

// Relatório de evolução: só copia o que já está registrado. Não calcula nota nem escreve conclusão clínica.

export type ReportPhoto = { path: string; lines: PostureLines };
export type ReportData = {
  name: string; birth: string | null; joined: string;
  goal?: string; diagnosis?: { text: string; on: string };
  attendance?: { total: number; months: { month: string; n: number }[] };
  pain?: { points: { on: string; before: number | null; after: number | null }[]; first?: { on: string; text: string }; last?: { on: string; text: string } };
  measures?: { first: string | null; last: string; rows: { group: string; label: string; first: string; last: string }[] };
  photos?: { before: string; after: string; views: { view: string; a: ReportPhoto; b: ReportPhoto }[] };
  notes?: { on: string; text: string }[];
  message?: string;
  signer: { name: string; crefito: string; path?: string };
};
export type Report = { id: string; starts_on: string; ends_on: string; data: ReportData; shared_at: string | null; created_at: string };
export const REPORT_SELECT = "id, starts_on, ends_on, data, shared_at, created_at";

export const SECTIONS = [
  ["goal", "Objetivo do aluno"], ["attendance", "Aulas realizadas"], ["pain", "Dor registrada nas sessões"], ["measures", "Medidas das avaliações"],
  ["photos", "Fotos de postura"], ["notes", "Recados já compartilhados"], ["diagnosis", "Diagnóstico fisioterapêutico"],
] as const;
export type Section = (typeof SECTIONS)[number][0];

/** Grupos que podem ir para o relatório. Sinais de alerta e assoalho pélvico ficam só na ficha. */
const GROUPS = ["Postura", "Mobilidade e flexibilidade", "Amplitude em graus", "Encurtamentos", "Força", "Força de 0 a 5", "Equilíbrio e respiração", "Testes funcionais"];
const PRIVATE = ["pelvic", "Força.assoalho"];

export function buildReport({ client, starts, ends, sections, evolutions, assessments, attended, goal, photos, before, after, message, signer }: {
  client: { full_name: string | null; email: string; birth_date: string | null; joined_on: string };
  starts: string; ends: string; sections: Set<string>; evolutions: Evolution[]; assessments: Assessment[]; attended: string[]; goal: string | null;
  photos: PosturePhoto[]; before: string; after: string; message: string; signer: ReportData["signer"];
}): ReportData {
  const inside = (d: string) => d >= starts && d <= ends;
  const evo = evolutions.filter((e) => inside(e.session_date)).sort((a, b) => a.session_date.localeCompare(b.session_date));
  const signed = assessments.filter((a) => a.status === "signed" && a.evaluated_on <= ends).sort((a, b) => (a.evaluated_on + a.signed_at).localeCompare(b.evaluated_on + b.signed_at));
  const out: ReportData = { name: client.full_name || client.email, birth: client.birth_date, joined: client.joined_on, signer };
  if (sections.has("goal") && goal?.trim()) out.goal = goal.trim();
  if (sections.has("attendance")) {
    const days = attended.filter(inside), months: { month: string; n: number }[] = [];
    for (let m = starts.slice(0, 7); m <= ends.slice(0, 7); ) {
      months.push({ month: m, n: days.filter((d) => d.startsWith(m)).length });
      const [y, k] = m.split("-").map(Number); m = k === 12 ? `${y + 1}-01` : `${y}-${String(k + 1).padStart(2, "0")}`;
    }
    out.attendance = { total: days.length, months };
  }
  if (sections.has("pain")) {
    const points = evo.filter((e) => e.pain_before != null || e.pain_after != null).map((e) => ({ on: e.session_date, before: e.pain_before, after: e.pain_after }));
    const maps = evo.filter((e) => e.pain_regions?.length).map((e) => ({ on: e.session_date, text: regionsText(e.pain_regions!) }));
    if (points.length || maps.length) out.pain = { points, first: maps[0], last: maps.length > 1 ? maps[maps.length - 1] : undefined };
  }
  const last = signed[signed.length - 1];
  if (sections.has("measures") && last) {
    // compara com a avaliação que já valia no começo do período; sem ela, com a primeira
    const base = signed.filter((a) => a !== last && a.evaluated_on <= starts).pop() ?? (signed[0] === last ? undefined : signed[0]);
    const old = new Map(base ? measuresOf(base.data).map((m) => [m.key, m.text]) : []);
    const rows = measuresOf(last.data).filter((m) => GROUPS.includes(m.group) && !PRIVATE.includes(m.key) && (m.text || old.get(m.key))).map((m) => ({ group: m.group, label: m.label, first: old.get(m.key) ?? "", last: m.text }));
    if (rows.length) out.measures = { first: base?.evaluated_on ?? null, last: last.evaluated_on, rows };
  }
  if (sections.has("diagnosis") && last?.data.diagnosis?.trim()) out.diagnosis = { text: last.data.diagnosis.trim(), on: last.evaluated_on };
  if (sections.has("photos") && before && after && before !== after) {
    // só entram fotos que o aluno já pode ver
    const at = (d: string, v: string) => photos.find((p) => p.taken_on === d && p.view === v && p.shared_with_student);
    const views = VIEWS.flatMap(([v]) => { const a = at(before, v), b = at(after, v); return a && b ? [{ view: v as string, a: { path: a.path, lines: a.lines }, b: { path: b.path, lines: b.lines } }] : []; });
    if (views.length) out.photos = { before, after, views };
  }
  if (sections.has("notes")) {
    const notes = evo.filter((e) => e.shared_with_student && e.student_note?.trim()).map((e) => ({ on: e.session_date, text: e.student_note!.trim() }));
    if (notes.length) out.notes = notes.slice(-8);
  }
  if (message.trim()) out.message = message.trim();
  return out;
}
