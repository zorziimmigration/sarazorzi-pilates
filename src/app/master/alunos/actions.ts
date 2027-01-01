"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";
import type { ActionResult } from "@/components/action-form";

const toCents = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const n = Math.round(Number(s) * 100);
  return s && Number.isFinite(n) && n >= 0 ? n : null;
};
const text = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max) || null;

export async function saveClient(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Informe um e-mail válido." };
  const due = fd.get("due_day") ? Number(fd.get("due_day")) : null;
  if (due !== null && (!Number.isInteger(due) || due < 1 || due > 31)) return { error: "Dia de vencimento entre 1 e 31." };
  const weekly = fd.get("weekly_sessions") ? Number(fd.get("weekly_sessions")) : null;
  let fee = toCents(fd.get("fee"));
  if (fee === null && weekly) fee = (await sb.from("studio_plans").select("price_cents").eq("weekly_sessions", weekly).maybeSingle()).data?.price_cents ?? null;
  const row = {
    email, full_name: text(fd, "full_name", 200), phone: text(fd, "phone", 40), birth_date: text(fd, "birth_date"),
    sex: ["F", "M"].includes(String(fd.get("sex"))) ? String(fd.get("sex")) : null,
    address: text(fd, "address"), emergency_name: text(fd, "emergency_name", 200), emergency_phone: text(fd, "emergency_phone", 40),
    health_restrictions: text(fd, "health_restrictions", 2000), admin_notes: text(fd, "admin_notes", 2000),
    monthly_fee_cents: fee, weekly_sessions: weekly, due_day: due,
    ...(text(fd, "joined_on") ? { joined_on: text(fd, "joined_on") } : {}),
  };
  const id = text(fd, "id");
  const { data, error } = id
    ? await sb.from("clients").update({ ...row, status: String(fd.get("status") ?? "ativo") }).eq("id", id).select("id").single()
    : await sb.from("clients").insert(row).select("id").single();
  if (error) return { error: error.code === "23505" ? "Já existe um aluno com esse e-mail." : "Não foi possível salvar. Confira os dados." };
  revalidatePath("/master", "layout");
  if (!id) redirect(`/master/alunos/${data.id}?aba=horarios&novo=1`);
  return { ok: "Cadastro salvo." };
}
export async function toggleAccess(id: string, enabled: boolean) {
  const { sb } = await requireRole("master");
  await sb.from("clients").update({ access_enabled: enabled }).eq("id", id);
  revalidatePath("/master/alunos", "layout");
}
export async function setStatus(id: string, status: "ativo" | "pausado" | "cancelado"): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.from("clients").update({ status }).eq("id", id);
  revalidatePath("/master", "layout");
  return error ? { error: "Não foi possível alterar." } : { ok: "Alterado." };
}
export async function saveSchedule(clientId: string, slots: { weekday: number; time: string }[], starts: string | null): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { data, error } = await sb.rpc("set_client_schedule", { p_client: clientId, p_slots: slots, p_starts: starts });
  revalidatePath("/master", "layout");
  if (error) return { error: friendlyError(error.message) };
  const full = Number(data);
  return { ok: full > 0 ? `Salvo. Em ${full} ${full === 1 ? "data" : "datas"} a turma já está lotada; o app tenta de novo quando abrir vaga.` : "Horários salvos. As próximas semanas já estão na agenda." };
}
export async function grantMakeup(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("grant_makeup", { p_client: String(fd.get("id")), p_note: text(fd, "note", 200) });
  revalidatePath("/master/alunos", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "Reposição concedida." };
}
export async function revokeMakeup(id: string): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("revoke_makeup", { p_id: id });
  revalidatePath("/master/alunos", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "Retirada." };
}
export async function requestSignature(clientId: string): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("request_new_signature", { p_client: clientId });
  revalidatePath("/master/alunos", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: "Pedido enviado. O aluno assina no próximo acesso." };
}
