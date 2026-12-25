"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";
import type { ActionResult } from "@/components/action-form";

const UUID = /^[0-9a-f-]{36}$/i;
const refresh = () => revalidatePath("/master", "layout");
const num = (fd: FormData, k: string, max: number) => { const n = Math.round(Number(fd.get(k))); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : null; };

export type VideoFields = { video_path: string | null; poster_path: string | null; video_s: number | null; video_ratio: number | null };
/** Grava o exercício da biblioteca. `video` só vem quando o vídeo mudou. */
export async function saveExercise(id: string | null, d: { title: string; area: string; instructions: string }, video?: VideoFields): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const title = d.title.trim().slice(0, 120);
  if (!title) return { error: "Dê um nome ao exercício." };
  const row = { title, area: d.area.trim().slice(0, 40) || null, instructions: d.instructions.trim().slice(0, 2000) || null, ...(video && { video_path: video.video_path, poster_path: video.poster_path, video_s: video.video_s, video_ratio: video.video_ratio }) };
  const { data, error } = id
    ? await sb.from("exercises").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id")
    : await sb.from("exercises").insert(row).select("id");
  if (error || !data?.length) return { error: "Não foi possível salvar o exercício. Tente novamente." };
  refresh();
  return { ok: "Salvo." };
}
export async function archiveExercise(id: string, active: boolean): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("exercises").update({ active, updated_at: new Date().toISOString() }).eq("id", id);
  refresh();
  return error ? { error: friendlyError(error.message) } : { ok: active ? "De volta à biblioteca." : "Arquivado." };
}

/** Plano do aluno: inclui ou ajusta um exercício. */
export async function assignExercise(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const client = String(fd.get("client")), exercise = String(fd.get("exercise"));
  if (!UUID.test(client) || !UUID.test(exercise)) return { error: "Escolha o exercício." };
  const { error } = await sb.rpc("assign_exercise", { p_client: client, p_exercise: exercise, p_sets: num(fd, "sets", 20), p_reps: num(fd, "reps", 200), p_hold: num(fd, "hold", 600), p_per_week: num(fd, "per_week", 7) ?? 3, p_note: String(fd.get("note") ?? "").slice(0, 500) });
  if (error) return { error: friendlyError(error.message) };
  refresh();
  return { ok: "Salvo." };
}
export async function retireExercise(item: string): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("client_exercises").update({ active: false, updated_at: new Date().toISOString() }).eq("id", item);
  refresh();
  return error ? { error: friendlyError(error.message) } : { ok: "Retirado." };
}
