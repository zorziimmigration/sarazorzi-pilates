"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";

export async function bookFor(clientId: string, date: string, time: string) {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("book_class", { p_date: date, p_time: time, p_client: clientId, p_key: null });
  revalidatePath("/master/agenda");
  return error ? { error: friendlyError(error.message) } : { ok: true };
}
export async function setAttendance(id: string, status: string) {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("set_attendance", { p_id: id, p_status: status });
  revalidatePath("/master/agenda");
  return error ? { error: friendlyError(error.message) } : { ok: true };
}
export async function cancelBooking(id: string) {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("cancel_booking", { p_id: id });
  revalidatePath("/master/agenda");
  return error ? { error: friendlyError(error.message) } : { ok: true };
}
export async function setSlotOverride(date: string, time: string, blocked: boolean, capacity: number | null) {
  const { sb } = await requireRole("master");
  if (capacity !== null) {
    const { count } = await sb.from("bookings").select("id", { count: "exact", head: true })
      .eq("class_date", date).eq("start_time", time).not("status", "in", "(cancelado,cancelado_tarde)");
    if ((count ?? 0) > capacity) return { error: `Já existem ${count} alunos nesse horário. Remaneje ou cancele alguém antes de reduzir para ${capacity}.` };
  }
  await sb.from("slot_overrides").delete().eq("class_date", date).eq("start_time", time);
  if (blocked || capacity !== null) {
    const { error } = await sb.from("slot_overrides").insert({ class_date: date, start_time: time, blocked, capacity });
    if (error) return { error: "Não foi possível salvar." };
  }
  revalidatePath("/master/agenda");
  return { ok: true };
}
