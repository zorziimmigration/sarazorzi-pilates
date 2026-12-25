"use server";
import { redirect, RedirectType } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { STEPS, type Assessment, type AssessmentData } from "@/lib/assessment";
import { smartSummary, type Evolution } from "@/lib/clinical";
import { REGIONS, type RegionAnswer } from "@/lib/intake";
import { buildReport, SECTIONS } from "@/lib/report";
import { PHOTO_SELECT, type PosturePhoto } from "@/lib/posture";
import { friendlyError, todayISO } from "@/lib/format";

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

/** Cria o relatório com uma cópia do que foi escolhido. Nasce escondido do aluno. */
export async function createReport(clientId: string, f: { starts: string; ends: string; sections: string[]; before: string; after: string; message: string; name: string; crefito: string; path: string }) {
  const { sb } = await requireRole("master");
  const day = /^\d{4}-\d{2}-\d{2}$/, name = f.name.trim().slice(0, 200), crefito = f.crefito.trim().slice(0, 30);
  if (!day.test(f.starts) || !day.test(f.ends) || f.starts > f.ends || f.ends > todayISO()) return { error: "Confira as datas do período." };
  if (Number(f.ends.slice(0, 4)) - Number(f.starts.slice(0, 4)) > 10) return { error: "Escolha um período de até 10 anos." };
  if (name.length < 5 || crefito.length < 3) return { error: "Preencha seu nome completo e o CREFITO." };
  if (f.path && (f.path.length > 30000 || !/^[ML0-9 .]+$/.test(f.path))) return { error: "Assine novamente no quadro." };
  const sections = new Set(f.sections.filter((x) => SECTIONS.some(([k]) => k === x)));
  if (!sections.size && !f.message.trim()) return { error: "Escolha ao menos uma parte para o relatório." };
  const [client, evolutions, assessments, attended, anamnesis, photos] = await Promise.all([
    sb.from("clients").select("full_name, email, birth_date, joined_on").eq("id", clientId).maybeSingle(),
    sb.from("session_evolutions").select("*").eq("client_id", clientId).gte("session_date", f.starts).lte("session_date", f.ends).order("session_date").order("created_at"),
    sb.from("clinical_assessments").select("*").eq("client_id", clientId).eq("status", "signed"),
    sb.from("bookings").select("class_date").eq("client_id", clientId).in("status", ["presente", "reposicao"]).gte("class_date", f.starts).lte("class_date", f.ends),
    sb.from("clinical_anamnesis").select("student_goal_note").eq("client_id", clientId).maybeSingle(),
    sb.from("posture_photos").select(PHOTO_SELECT).eq("client_id", clientId),
  ]);
  // um relatório de saúde não sai pela metade por falha de leitura
  if (!client.data || [client, evolutions, assessments, attended, anamnesis, photos].some((r) => r.error)) return { error: "Não foi possível ler os registros. Tente novamente." };
  const data = buildReport({
    client: client.data, starts: f.starts, ends: f.ends, sections, evolutions: evolutions.data as Evolution[], assessments: assessments.data as Assessment[],
    attended: attended.data!.map((b) => b.class_date as string), goal: anamnesis.data?.student_goal_note ?? null, photos: photos.data as PosturePhoto[],
    before: f.before, after: f.after, message: f.message.slice(0, 4000), signer: { name, crefito, ...(f.path ? { path: f.path } : {}) },
  });
  const { error } = await sb.from("evolution_reports").insert({ client_id: clientId, starts_on: f.starts, ends_on: f.ends, data });
  if (error) return { error: "Não foi possível guardar o relatório. Tente novamente." };
  revalidatePath(`/master/ficha/${clientId}/relatorio`);
  return { ok: true };
}
export async function shareReport(id: string, clientId: string, shared: boolean) {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("share_report", { p_id: id, p_shared: shared });
  revalidatePath(`/master/ficha/${clientId}/relatorio`);
  return error ? { error: friendlyError(error.message) } : { ok: true };
}
export async function deleteReport(id: string, clientId: string) {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("evolution_reports").delete().eq("id", id);
  revalidatePath(`/master/ficha/${clientId}/relatorio`);
  return error ? { error: "Não foi possível apagar. Tente novamente." } : { ok: true };
}
