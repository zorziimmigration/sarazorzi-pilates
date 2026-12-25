"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { STEPS, type AssessmentData } from "@/lib/assessment";
import { smartSummary } from "@/lib/clinical";
import { REGIONS, type RegionAnswer } from "@/lib/intake";

const IDS = new Set(REGIONS.map((r) => r.id));
function regionsFrom(fd: FormData, k: string): RegionAnswer[] {
  try {
    const v = JSON.parse(String(fd.get(k) ?? "[]"));
    if (!Array.isArray(v)) return [];
    return v.filter((r) => r && IDS.has(r.id)).slice(0, 20).map((r) => ({
      id: String(r.id),
      ...(["D", "E", "A"].includes(r.side) ? { side: r.side } : {}),
      ...(Number.isInteger(r.intensity) && r.intensity >= 0 && r.intensity <= 10 ? { intensity: r.intensity } : {}),
    }));
  } catch { return []; }
}
const PROG = ["piorou", "igual", "melhorou", "muito_melhor"];

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim().slice(0, 4000) || null;
const pain = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "");
  if (v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 10 ? n : null;
};

/** Guarda o rascunho da avaliação. Um por aluno; a assinada nunca é alterada (RLS). */
export async function saveAssessmentDraft(clientId: string, data: AssessmentData, step: number) {
  const { sb } = await requireRole("master");
  const row = { data, step: Math.max(0, Math.min(STEPS.length - 1, step | 0)), updated_at: new Date().toISOString() };
  const { data: hit, error } = await sb.from("clinical_assessments").update(row).eq("client_id", clientId).eq("status", "draft").select("id");
  if (error) return { error: "Não foi possível salvar agora." };
  if (!hit.length) {
    const { error: e } = await sb.from("clinical_assessments").insert({ client_id: clientId, ...row });
    if (e) return { error: "Não foi possível salvar agora." };
  }
  return { ok: true };
}

export async function signAssessment(clientId: string, data: AssessmentData, sign: { name: string; crefito: string; path: string }) {
  const { sb } = await requireRole("master");
  const draft = await saveAssessmentDraft(clientId, data, STEPS.length - 1);
  if (draft.error) return { error: draft.error };
  const { error } = await sb.rpc("sign_assessment", { p_client: clientId, p_data: data, p_name: sign.name, p_crefito: sign.crefito, p_signature: sign.path });
  if (error) return { error: error.message.startsWith("FICHA: ") ? error.message.slice(7) : "Não foi possível assinar. Tente novamente." };
  revalidatePath("/master", "layout");
  redirect(`/master/ficha/${clientId}`, RedirectType.replace);
}

export async function saveEvolution(_: unknown, fd: FormData) {
  const { sb, user } = await requireRole("master");
  const client_id = String(fd.get("client_id") ?? "");
  const id = String(fd.get("id") ?? "") || null;
  const input = {
    name: "",
    pain_before: pain(fd, "pain_before"),
    pain_after: pain(fd, "pain_after"),
    equipment: fd.getAll("equipment").map(String).slice(0, 20),
    worked_on: txt(fd, "worked_on") ?? "",
    notes: txt(fd, "notes") ?? "",
    next_plan: txt(fd, "next_plan") ?? "",
  };
  const session_date = String(fd.get("session_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(session_date)) return { error: "Informe a data da sessão." };
  if (!input.worked_on && !input.notes && input.pain_before == null && input.pain_after == null && !fd.get("progress"))
    return { error: "Escreva ao menos o que foi trabalhado ou uma observação." };
  const row = {
    client_id,
    booking_id: String(fd.get("booking_id") ?? "") || null,
    session_date,
    pain_before: input.pain_before,
    pain_after: input.pain_after,
    pain_regions: regionsFrom(fd, "pain_regions"),
    progress: PROG.includes(String(fd.get("progress"))) ? String(fd.get("progress")) : null,
    equipment: input.equipment,
    worked_on: input.worked_on || null,
    notes: input.notes || null,
    next_plan: input.next_plan || null,
    summary: await smartSummary(input),
    student_note: txt(fd, "student_note"),
    shared_with_student: fd.get("shared_with_student") === "on",
    updated_at: new Date().toISOString(),
  };
  const { error } = id
    ? await sb.from("session_evolutions").update(row).eq("id", id)
    : await sb.from("session_evolutions").insert({ ...row, created_by: user.id });
  if (error) return { error: ["42P01", "PGRST205"].includes(error.code) ? "A ficha clínica ainda não foi ativada no banco (migração 0010)." : error.code === "23505" ? "Essa aula já tem evolução registrada." : "Não foi possível salvar a evolução." };
  if (row.booking_id && !id) {
    const { data: b } = await sb.from("bookings").select("status").eq("id", row.booking_id).maybeSingle();
    if (b && ["agendado", "confirmado"].includes(b.status)) await sb.rpc("set_attendance", { p_id: row.booking_id, p_status: "presente" });
  }
  revalidatePath(`/master/ficha/${client_id}`);
  revalidatePath("/master");
  return { ok: true, at: Date.now() };
}

export async function deleteEvolution(id: string, clientId: string) {
  const { sb } = await requireRole("master");
  await sb.from("session_evolutions").delete().eq("id", id);
  revalidatePath(`/master/ficha/${clientId}`);
}

export async function saveIntakeNotes(intakeId: string, clientId: string, notes: string) {
  const { sb, user } = await requireRole("master");
  const { error } = await sb.from("client_intakes")
    .update({ physio_notes: notes.trim().slice(0, 8000) || null, notes_updated_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", intakeId).eq("client_id", clientId);
  if (error) return { error: "Não foi possível salvar as observações." };
  revalidatePath(`/master/ficha/${clientId}`);
  return { ok: true };
}

async function intakeRpc(fn: "request_intake" | "remind_intake" | "cancel_intake_request", clientId: string, ok: string): Promise<{ ok?: string; error?: string }> {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc(fn, { p_client: clientId });
  revalidatePath("/master", "layout");
  if (!error) return { ok };
  return { error: error.message.includes("LEMBRETE_RECENTE") ? "Já houve um lembrete nas últimas 12 horas. Se preferir, chame pelo WhatsApp." : error.message.includes("ANAMNESE_EM_DIA") ? "O aluno acabou de responder." : "Não foi possível agora. Tente novamente." };
}
/** Nova anamnese: começa em branco e exige outra assinatura. As anteriores ficam no histórico. */
export async function requestNewIntake(clientId: string) { return intakeRpc("request_intake", clientId, "Pedido enviado. O aluno recebe o aviso no app."); }
export async function remindIntake(clientId: string) { return intakeRpc("remind_intake", clientId, "Lembrete enviado."); }
export async function cancelIntakeRequest(clientId: string) { return intakeRpc("cancel_intake_request", clientId, "Pedido cancelado. Vale a anamnese anterior."); }
