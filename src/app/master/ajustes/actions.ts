"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";
import type { ActionResult } from "@/components/action-form";

export async function saveRules(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("owner");
  const row: Record<string, string | number> = { studio_name: String(fd.get("studio_name") ?? "").trim(), updated_at: new Date().toISOString() };
  for (const k of ["class_minutes", "min_advance_minutes", "max_days_ahead", "max_active_bookings"]) row[k] = Number(fd.get(k));
  if (!row.studio_name) return { error: "Informe o nome do estúdio." };
  const { error } = await sb.from("settings").update(row).eq("id", 1);
  revalidatePath("/master", "layout");
  return error ? { error: "Não foi possível salvar. Confira os números." } : { ok: "Salvo." };
}
export async function saveAdministrator(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("owner");
  const { error } = await sb.rpc("set_studio_admin", { p_email: String(fd.get("admin_email") ?? "").trim() || null });
  revalidatePath("/master/ajustes");
  return error ? { error: "Não foi possível alterar o acesso. Confira o e-mail e se já existe cadastro de aluno." } : { ok: "Acesso atualizado." };
}
/** Horário padrão da semana. As aulas já marcadas não mudam. */
export async function saveSlot(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const start = String(fd.get("start_time") ?? ""), capacity = Number(fd.get("capacity")), kind = fd.get("kind") === "individual" ? "individual" : "grupo";
  const days = fd.getAll("weekday").map(Number).filter((d) => d >= 1 && d <= 5);
  if (!/^\d{2}:\d{2}$/.test(start) || !days.length) return { error: "Escolha os dias e o horário." };
  const { error } = await sb.from("time_slots").upsert(days.map((weekday) => ({ weekday, start_time: start, capacity: kind === "individual" ? 1 : Math.min(4, Math.max(1, capacity || 4)), kind, active: true, closed: false })), { onConflict: "weekday,start_time" });
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "Horário salvo." };
}
/** Abre ou fecha um horário em todas as semanas. Quem já está marcado continua. */
export async function toggleSlot(id: string, closed: boolean): Promise<{ error?: string }> {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("time_slots").update({ closed }).eq("id", id);
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : {};
}
