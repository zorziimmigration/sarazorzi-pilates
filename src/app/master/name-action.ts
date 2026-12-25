"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";

/** Nome da própria conta, usado só na saudação. */
export async function saveMyName(_: unknown, fd: FormData): Promise<{ error?: string }> {
  const { sb } = await requireRole("master");
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  if (name.length < 2) return { error: "Escreva seu nome." };
  const { error } = await sb.auth.updateUser({ data: { full_name: name } });
  if (error) return { error: "Não foi possível salvar agora." };
  revalidatePath("/master");
  return {};
}
