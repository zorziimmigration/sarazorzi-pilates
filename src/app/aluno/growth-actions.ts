"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";

export async function answerReview(choice: "abriu" | "dispensou") {
  const { sb } = await requireRole("student");
  await sb.rpc("answer_review", { p_choice: choice });
  revalidatePath("/aluno");
}
