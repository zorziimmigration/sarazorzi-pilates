"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";
import type { ActionResult } from "@/components/action-form";

export async function reportPayment(competence: string): Promise<ActionResult> {
  const { sb } = await requireRole("student");
  if (!/^\d{4}-\d{2}-01$/.test(competence)) return { error: "Não foi possível avisar. Atualize a tela." };
  const { error } = await sb.rpc("report_payment", { p_competence: competence });
  revalidatePath("/aluno", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "A Sara foi avisada." };
}
