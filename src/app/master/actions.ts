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
  const { error } = blocked || capacity !== null
    ? await sb.from("slot_overrides").upsert({ class_date: date, start_time: time, blocked, capacity }, { onConflict: "class_date,start_time" })
    : await sb.from("slot_overrides").delete().eq("class_date", date).eq("start_time", time);
  if (error) return { error: friendlyError(error.message) };
  revalidatePath("/master/agenda");
  return { ok: true };
}

export async function bookWeeklyFor(clientId: string, date: string, time: string, weeks: number, series: string) {
  const { sb } = await requireRole("master");
  if (!Number.isInteger(weeks) || weeks < 2 || weeks > 12) return { error: "Escolha de 2 a 12 semanas." };
  const { error } = await sb.rpc("book_weekly_series", { p_client: clientId, p_date: date, p_time: time, p_weeks: weeks, p_series: series });
  if (error) return { error: friendlyError(error.message) + " Nenhuma nova aula da série foi reservada." };
  revalidatePath("/master/agenda");
  return { ok: true };
}
