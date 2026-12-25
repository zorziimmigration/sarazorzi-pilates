import type { SupabaseClient } from "@supabase/supabase-js";
import { risksOf, type IntakeAnswers } from "@/lib/intake";

/** Pontos de atenção da anamnese mais recente de cada aluno. Só a equipe consegue ler (RLS). */
export async function risksByClient(sb: SupabaseClient, ids: string[]): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  if (!ids.length) return out;
  const { data } = await sb.from("client_intakes").select("client_id, answers").eq("status", "completed").in("client_id", [...new Set(ids)]).order("created_at", { ascending: false });
  for (const r of (data ?? []) as { client_id: string; answers: IntakeAnswers | null }[]) out[r.client_id] ??= risksOf(r.answers ?? {});
  return out;
}
