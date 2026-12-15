"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { cleanAnswers, intakeError, type IntakeAnswers } from "@/lib/intake";

export async function saveIntakeDraft(answers: IntakeAnswers, step: number) {
  const { sb } = await requireRole("student", { skipIntake: true });
  const { error } = await sb.rpc("save_intake_draft", { p_answers: answers, p_step: Math.max(0, Math.min(20, step | 0)) });
  return error ? { error: "Não foi possível salvar agora." } : { ok: true };
}

export async function submitIntake(answers: IntakeAnswers, consent: boolean) {
  const { sb } = await requireRole("student", { skipIntake: true });
  const a = cleanAnswers(answers);
  const err = !consent ? "É preciso autorizar o uso dos dados de saúde." : intakeError(a);
  if (err) return { error: err };
  const { error } = await sb.rpc("submit_intake", { p_answers: a, p_consent: consent });
  if (error) return { error: error.message.startsWith("INTAKE: ") ? error.message.slice(8) : "Não foi possível enviar. Tente novamente." };
  revalidatePath("/aluno", "layout");
  redirect("/aluno?anamnese=ok");
}
