"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { smartSummary } from "@/lib/clinical";
import { REGIONS, regionLabel, type RegionAnswer } from "@/lib/intake";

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

export async function saveAnamnesis(_: unknown, fd: FormData) {
  const { sb, user } = await requireRole("master");
  const client_id = String(fd.get("client_id") ?? "");
  const re = Number(fd.get("reevaluation_days") || 60);
  const row = {
    client_id,
    chief_complaint: txt(fd, "chief_complaint"),
    injuries: txt(fd, "injuries"),
    conditions: txt(fd, "conditions"),
    medications: txt(fd, "medications"),
    pain_level: pain(fd, "pain_level"),
    pain_map: regionsFrom(fd, "pain_map"),
    pain_areas: regionsFrom(fd, "pain_map").map((r) => regionLabel(r.id)),
    posture_notes: txt(fd, "posture_notes"),
    goals: txt(fd, "goals"),
    medical_clearance: fd.get("medical_clearance") === "on",
    clearance_notes: txt(fd, "clearance_notes"),
    health_consent: fd.get("health_consent") === "on",
    evaluated_on: String(fd.get("evaluated_on") || "") || undefined,
    reevaluation_days: re >= 7 && re <= 365 ? re : 60,
    student_goal_note: txt(fd, "student_goal_note"),
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
  const { error } = await sb.from("clinical_anamnesis").upsert(row);
  if (error) return { error: ["42P01", "PGRST205"].includes(error.code) ? "A ficha clínica ainda não foi ativada no banco (migração 0010)." : "Não foi possível salvar a anamnese." };
  revalidatePath(`/master/ficha/${client_id}`);
  return { ok: true, at: Date.now() };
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

/** Pede ao aluno uma nova mini anamnese (reavaliação). As anteriores ficam no histórico. */
export async function requestNewIntake(clientId: string) {
  const { sb, user } = await requireRole("master");
  const { error } = await sb.from("client_intakes").insert({ client_id: clientId, requested_by: user.id });
  if (error) return { error: error.code === "23505" ? "Já existe uma anamnese pendente para este aluno." : "Não foi possível solicitar." };
  revalidatePath(`/master/ficha/${clientId}`);
  return { ok: true };
}
