"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import type { Felt } from "@/lib/exercises";

/** Marca ou desmarca o exercício de hoje. Devolve false quando não deu para gravar. */
export async function logExercise(item: string, done: boolean, felt: Felt | null): Promise<boolean> {
  const { sb } = await requireRole("student");
  const { error } = await sb.rpc("log_exercise", { p_item: item, p_done: done, p_felt: felt });
  revalidatePath("/aluno", "layout");
  return !error;
}
