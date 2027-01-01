"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { cleanAnswers, intakeError, type IntakeAnswers } from "@/lib/intake";

export async function saveIntakeDraft(answers: IntakeAnswers, step: number) {
  const { sb } = await requireRole("student", { skipIntake: true });
  const { error } = await sb.rpc("save_intake_draft", { p_answers: answers, p_step: Math.max(0, Math.min(20, step | 0)) });
  return error ? { error: "Não foi possível salvar agora." } : { ok: true };
}

export type IntakeSignature = { name: string; guardian: boolean; path: string };

export async function submitIntake(answers: IntakeAnswers, consent: boolean, sign: IntakeSignature) {
  const { sb } = await requireRole("student", { skipIntake: true });
  const a = cleanAnswers(answers);
  const err = !consent ? "É preciso autorizar o uso dos dados de saúde." : intakeError(a);
  if (err) return { error: err };
  const { error } = await sb.rpc("submit_signed_intake", { p_answers: a, p_consent: consent, p_name: sign.name, p_guardian: sign.guardian, p_signature: sign.path.trim() });
  if (error) return { error: intakeMessage(error.message) };
  revalidatePath("/aluno", "layout");
  redirect("/aluno?anamnese=ok", RedirectType.replace);
}

/** Assina uma anamnese respondida antes de a assinatura existir. */
export async function signIntake(sign: IntakeSignature) {
  const { sb } = await requireRole("student", { skipIntake: true });
  const { error } = await sb.rpc("sign_my_intake", { p_name: sign.name, p_guardian: sign.guardian, p_signature: sign.path.trim() });
  if (error) return { error: intakeMessage(error.message) };
  revalidatePath("/aluno/anamnese");
  return { ok: true };
}

const intakeMessage = (m: string) => m.startsWith("INTAKE: ") ? m.slice(8) : "Não foi possível enviar. Tente novamente.";
