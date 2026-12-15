import type { RegionAnswer } from "@/lib/intake";
export const BODY_AREAS = [
  "Cervical", "Ombros", "Torácica", "Lombar", "Quadril", "Joelhos", "Tornozelos/pés",
  "Punhos/mãos", "Cotovelos", "Pelve/assoalho", "Sacroilíaca", "Outro",
];
export const EQUIPMENT = ["Reformer", "Cadillac", "Chair", "Barrel", "Solo (Mat)", "Bola", "Faixa elástica", "Magic circle"];

export type Evolution = {
  id: string; session_date: string; pain_before: number | null; pain_after: number | null;
  equipment: string[]; worked_on: string | null; notes: string | null; next_plan: string | null;
  summary: string | null; student_note: string | null; shared_with_student: boolean;
  pain_regions?: RegionAnswer[] | null; progress?: string | null;
};
export type Anamnesis = {
  client_id: string; chief_complaint: string | null; injuries: string | null; conditions: string | null;
  medications: string | null; pain_level: number | null; pain_areas: string[]; posture_notes: string | null;
  goals: string | null; medical_clearance: boolean; clearance_notes: string | null; health_consent: boolean;
  evaluated_on: string; reevaluation_days: number; student_goal_note: string | null;
  pain_map?: RegionAnswer[] | null;
};

type In = { name: string; pain_before: number | null; pain_after: number | null; equipment: string[]; worked_on: string; notes: string; next_plan: string };

/** Resumo padronizado sem custo (sempre disponível). */
export function templateSummary(e: In) {
  const pain = e.pain_before != null || e.pain_after != null
    ? `Dor ${e.pain_before ?? "?"} → ${e.pain_after ?? "?"}/10${e.pain_before != null && e.pain_after != null ? (e.pain_after < e.pain_before ? " (melhora)" : e.pain_after > e.pain_before ? " (piora)" : " (estável)") : ""}.`
    : "";
  return [
    pain,
    e.equipment.length ? `Aparelhos: ${e.equipment.join(", ")}.` : "",
    e.worked_on ? `Trabalhado: ${e.worked_on.trim()}` : "",
    e.notes ? `Observações: ${e.notes.trim()}` : "",
    e.next_plan ? `Próxima aula: ${e.next_plan.trim()}` : "",
  ].filter(Boolean).join("\n");
}

/** Resumo por IA, só se ANTHROPIC_API_KEY estiver configurada. Em caso de falha, volta ao template. */
export async function smartSummary(e: In) {
  const base = templateSummary(e);
  const key = (process.env as Record<string, string | undefined>)["ANTHROPIC_API_KEY"];
  if (!key) return base;
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 400,
        system: "Você é assistente de uma fisioterapeuta de pilates. Escreva em português do Brasil um resumo clínico curto (máx. 5 linhas), objetivo, com: o que foi trabalhado, aparelhos, dor antes/depois, observações relevantes e plano para a próxima aula. Não invente dados. Não use o nome do paciente.",
        messages: [{ role: "user", content: base || "Sem dados." }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) return base;
    const j = (await r.json()) as { content?: { type: string; text?: string }[] };
    return j.content?.find((c) => c.type === "text")?.text?.trim() || base;
  } catch { return base; }
}

export function reevalDue(a: Pick<Anamnesis, "evaluated_on" | "reevaluation_days"> | null | undefined, today: string) {
  if (!a) return null;
  const d = new Date(a.evaluated_on + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + a.reevaluation_days);
  const due = d.toISOString().slice(0, 10);
  return { due, overdue: due <= today };
}
