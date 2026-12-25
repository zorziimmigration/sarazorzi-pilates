"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/format";

type Result = { ok?: true; error?: string; message?: string };
type Client = Awaited<ReturnType<typeof requireRole>>["sb"];
async function agenda(run: (sb: Client) => PromiseLike<{ error: { message: string } | null; data?: unknown }>, message?: (data: unknown) => string | undefined): Promise<Result> {
  const { sb } = await requireRole("master");
  const { error, data } = await run(sb);
  revalidatePath("/master", "layout");
  return error ? { error: friendlyError(error.message) } : { ok: true, message: message?.(data) };
}

export async function bookFor(clientId: string, date: string, time: string, makeup = false) {
  const r = await agenda((sb) => sb.rpc(makeup ? "book_makeup" : "book_class", { p_date: date, p_time: time, p_client: clientId, p_key: null }));
  return r.error === friendlyError("SEM_REPOSICAO") ? { error: "Este aluno não tem reposição disponível. Conceda uma na página dele ou agende como aula comum." } : r;
}
export async function bookWeeklyFor(clientId: string, date: string, time: string, weeks: number, series: string): Promise<Result> {
  if (!Number.isInteger(weeks) || weeks < 2 || weeks > 12) return { error: "Escolha de 2 a 12 semanas." };
  const r = await agenda((sb) => sb.rpc("book_weekly_series", { p_client: clientId, p_date: date, p_time: time, p_weeks: weeks, p_series: series }));
  return r.error ? { error: r.error + " Nenhuma nova aula da série foi reservada." } : r;
}
export async function setAttendance(id: string, status: string) {
  return agenda((sb) => sb.rpc("set_attendance", { p_id: id, p_status: status }));
}
export async function cancelWith(id: string, kind: "aviso" | "tarde" | "remocao") {
  return agenda((sb) => sb.rpc("operator_cancel", { p_id: id, p_kind: kind }));
}
export async function restoreBooking(id: string) {
  return agenda((sb) => sb.rpc("restore_booking", { p_id: id }));
}
export async function rescheduleFor(id: string, date: string, time: string) {
  return agenda((sb) => sb.rpc("reschedule_booking", { p_id: id, p_date: date, p_time: time }));
}
export async function blockSlot(date: string, time: string, reason: string, credit: boolean) {
  return agenda((sb) => sb.rpc("block_slot", { p_date: date, p_time: time, p_reason: reason, p_credit: credit }),
    (n) => (Number(n) > 0 ? `Horário bloqueado. ${n} ${Number(n) === 1 ? "aluno avisado" : "alunos avisados"}.` : "Horário bloqueado."));
}
export async function unblockSlot(date: string, time: string) {
  return agenda((sb) => sb.rpc("unblock_slot", { p_date: date, p_time: time }));
}
/** Abre ou fecha para novos agendamentos, só na data ou toda semana. Quem já está marcado continua. */
export async function setSlotOpen(date: string, time: string, open: boolean, weekly: boolean) {
  return agenda((sb) => sb.rpc("set_slot_open", { p_date: date, p_time: time, p_open: open, p_weekly: weekly }));
}
/** Vagas ou tipo de aula só nesta data. Sem os dois, volta ao padrão da semana. */
export async function setSlotOptions(date: string, time: string, capacity: number | null, kind: "grupo" | "individual" | null) {
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 4)) return { error: "Escolha de 1 a 4 vagas." };
  return agenda((sb) => (capacity === null && kind === null
    ? sb.from("slot_overrides").update({ capacity: null, kind: null }).eq("class_date", date).eq("start_time", time)
    : sb.from("slot_overrides").upsert({ class_date: date, start_time: time, blocked: false, capacity, kind }, { onConflict: "class_date,start_time" })));
}
export async function addSession(clientId: string, serviceId: string, date: string, time: string) {
  return agenda((sb) => sb.rpc("add_session", { p_client: clientId, p_service: serviceId, p_date: date, p_time: time }));
}
