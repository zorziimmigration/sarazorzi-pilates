"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";

const toCents = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  return s ? Math.round(Number(s) * 100) : null;
};

export async function saveClient(_: unknown, fd: FormData) {
  const { sb } = await requireRole("master");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Informe um e-mail válido." };
  const due = fd.get("due_day") ? Number(fd.get("due_day")) : null;
  if (due !== null && (due < 1 || due > 31)) return { error: "Dia de vencimento entre 1 e 31." };
  const weekly = fd.get("weekly_sessions") ? Number(fd.get("weekly_sessions")) : null;
  const price = toCents(fd.get("session_price"));
  let fee = toCents(fd.get("fee"));
  if (fee === null && weekly && price !== null) fee = price * weekly * 4;
  const row = {
    email,
    full_name: String(fd.get("full_name") ?? "").trim() || null,
    phone: String(fd.get("phone") ?? "").trim() || null,
    birth_date: String(fd.get("birth_date") ?? "") || null,
    sex: ["F", "M"].includes(String(fd.get("sex"))) ? String(fd.get("sex")) : null,
    monthly_fee_cents: fee,
    weekly_sessions: weekly,
    session_price_cents: price,
    due_day: due,
    admin_notes: String(fd.get("admin_notes") ?? "").trim() || null,
  };
  const id = fd.get("id") as string | null;
  const { error } = id
    ? await sb.from("clients").update({ ...row, status: String(fd.get("status") ?? "ativo") }).eq("id", id)
    : await sb.from("clients").insert(row);
  if (error) return { error: error.code === "23505" ? "Já existe um aluno com esse e-mail." : "Não foi possível salvar." };
  revalidatePath("/master/alunos");
  return { ok: true };
}

export async function toggleAccess(id: string, enabled: boolean) {
  const { sb } = await requireRole("master");
  await sb.from("clients").update({ access_enabled: enabled }).eq("id", id);
  revalidatePath("/master/alunos");
}
