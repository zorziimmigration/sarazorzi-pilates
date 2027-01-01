"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";
import { TRIAL_STATUS } from "@/lib/studio";
import type { ActionResult } from "@/components/action-form";

export async function setTrialStatus(id: string, status: string): Promise<{ error?: string }> {
  const { sb } = await requireRole("master");
  if (!TRIAL_STATUS[status]) return { error: "Situação inválida." };
  const { error } = await sb.from("trial_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : {};
}
export async function deleteTrial(id: string): Promise<{ error?: string }> {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("trial_requests").delete().eq("id", id);
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : {};
}
export async function saveGrowth(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const p: Record<string, string | boolean> = { trial_enabled: fd.get("trial_enabled") === "on" };
  for (const k of ["crefito", "trial_note", "referral_note", "google_review_url", "review_milestone"]) p[k] = String(fd.get(k) ?? "").trim().slice(0, 500);
  const { error } = await sb.rpc("update_growth", { p });
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "Salvo." };
}
