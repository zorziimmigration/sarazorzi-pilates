"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { bridgeOf } from "@/lib/studio";
import { requireRole } from "@/lib/supabase/server";
import { friendlyError, todayISO, addDays } from "@/lib/format";
import { generatePushKeys } from "@/lib/webpush";
import { ambiguousPixKey, normalizePixKey } from "@/lib/pix";
import type { ActionResult } from "@/components/action-form";

const t = (fd: FormData, k: string, max = 300) => String(fd.get(k) ?? "").trim().slice(0, max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const cents = (s: string) => { if (!s) return null; const n = Math.round(Number(s.replace(/[^\d,.]/g, "").replace(/\./g, "").replace(",", ".")) * 100); return Number.isFinite(n) ? n : null; };
const refresh = () => revalidatePath("/master", "layout");

// ---------- Calendário ----------
export async function closureImpact(starts: string, ends: string): Promise<number> {
  const { sb } = await requireRole("master");
  if (!isDate(starts) || !isDate(ends)) return 0;
  const { data } = await sb.rpc("closure_impact", { p_starts: starts, p_ends: ends });
  return Number(data ?? 0);
}
export async function saveClosure(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const starts = t(fd, "starts"), ends = t(fd, "ends") || starts;
  if (!t(fd, "title") || !isDate(starts) || !isDate(ends)) return { error: "Informe o nome e as datas." };
  if (ends < starts) return { error: "A data final é anterior à inicial." };
  if (Date.parse(ends) - Date.parse(starts) > 60 * 86400000) return { error: "O período pode ter até 60 dias." };
  const { data, error } = await sb.rpc("save_closure", { p_id: t(fd, "id") || null, p_title: t(fd, "title", 120), p_kind: t(fd, "kind"), p_starts: starts, p_ends: ends,
    p_blocks: fd.get("blocks") === "on", p_gives: fd.get("gives") === "on", p_note: t(fd, "note", 500), p_announce: fd.get("announce") === "on" ? t(fd, "message", 2000) : null });
  if (error) { refresh(); return { error: friendlyError(error.message) }; }
  const r = data as { canceled: number; restored: number };
  const bridge = fd.get("bridge") === "on" && !t(fd, "id") ? bridgeOf(t(fd, "kind"), starts, ends) : null;
  let extra = "";
  if (bridge) {
    const { data: same } = await sb.from("studio_closures").select("id, title, kind, blocks").lte("starts_on", bridge).gte("ends_on", bridge);
    const pending = (same ?? []).find((x) => x.kind === "emenda");
    if (!(same ?? []).some((x) => x.blocks)) {
      const { data: b, error: failed } = await sb.rpc("save_closure", { p_id: pending?.id ?? null, p_title: pending?.title ?? `Emenda: ${t(fd, "title", 110)}`, p_kind: "emenda", p_starts: bridge, p_ends: bridge, p_blocks: true, p_gives: false, p_note: null, p_announce: null });
      if (failed) extra = " A emenda não foi fechada. Inclua a data separadamente."; else r.canceled += (b as { canceled: number }).canceled;
    }
  }
  refresh();
  return { ok: "Salvo." + extra + (r.canceled ? ` ${r.canceled} ${r.canceled === 1 ? "aula saiu" : "aulas saíram"} da agenda.` : "") + (r.restored ? ` ${r.restored} ${r.restored === 1 ? "aula voltou" : "aulas voltaram"} para a agenda.` : "") };
}
export async function deleteClosure(id: string): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const { error } = await sb.rpc("delete_closure", { p_id: id });
  refresh();
  return error ? { error: friendlyError(error.message) } : { ok: "Removido." };
}

// ---------- Comunicados ----------
export async function publishAnnouncement(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const message = t(fd, "message", 2000), days = Math.min(60, Math.max(1, Number(fd.get("days")) || 7));
  if (!message) return { error: "Escreva o comunicado." };
  const { error } = await sb.from("studio_announcements").insert({ title: t(fd, "title", 120) || null, message, kind: t(fd, "kind"), ends_on: addDays(todayISO(), days - 1) });
  refresh();
  return error ? { error: "Não foi possível publicar." } : { ok: "Publicado para todos os alunos." };
}
export async function removeAnnouncement(id: string) {
  const { sb } = await requireRole("master");
  await sb.from("studio_announcements").delete().eq("id", id);
  refresh();
}

// ---------- Contrato ----------
export async function contractAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const body = String(fd.get("body") ?? "").replace(/\r\n/g, "\n").slice(0, 30000);
  const publish = fd.get("intent") === "publish";
  const { data, error } = publish ? await sb.rpc("publish_term", { p_body: body, p_note: t(fd, "note", 500) }) : await sb.rpc("save_term_draft", { p_body: body });
  // se a publicação falhar, o texto digitado não se perde
  if (publish && error) await sb.rpc("save_term_draft", { p_body: body });
  refresh();
  if (error) return { error: friendlyError(error.message) };
  return { ok: publish ? `Versão ${data} publicada. Os alunos assinam no próximo acesso.` : "Minuta salva. Os alunos ainda não veem." };
}

// ---------- Serviços ----------
export async function saveService(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const name = t(fd, "name", 120), id = t(fd, "id");
  if (!name) return { error: "Informe o nome." };
  const row = { name, description: t(fd, "description", 600) || null, cta: t(fd, "cta", 60) || null, kind: fd.get("kind") === "produto" ? "produto" : "servico", color: t(fd, "color") || "azul",
    duration_min: Number(fd.get("duration_min")) || null, price_cents: cents(t(fd, "price")), bookable: fd.get("bookable") === "on", active: fd.get("active") === "on" };
  const { error } = id ? await sb.from("studio_services").update(row).eq("id", id) : await sb.from("studio_services").insert(row);
  refresh();
  return error ? { error: "Não foi possível salvar. Confira os dados." } : { ok: "Salvo." };
}
export async function savePlans(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  for (const w of [1, 2, 3]) {
    const v = cents(t(fd, `p${w}`));
    if (v === null) return { error: "Informe os três valores." };
    const { error } = await sb.from("studio_plans").update({ price_cents: v, updated_at: new Date().toISOString() }).eq("weekly_sessions", w);
    if (error) return { error: "Não foi possível salvar." };
  }
  refresh();
  return { ok: "Valores salvos. Quem ainda não assinou já vê o preço novo no contrato; quem assinou continua com o valor da época." };
}
export async function answerRequest(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const status = t(fd, "status"), date = t(fd, "date"), time = t(fd, "time");
  if (status === "confirmado" && fd.get("needs_time") === "1" && (!isDate(date) || !time)) return { error: "Escolha a data e o horário." };
  const { error } = await sb.rpc("answer_request", { p_id: t(fd, "id"), p_status: status, p_date: date || null, p_time: time || null, p_reply: t(fd, "reply", 500) });
  refresh();
  return error ? { error: friendlyError(error.message) } : { ok: "Resposta enviada." };
}

// ---------- Estúdio e notificações ----------
export async function saveStudioInfo(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const p: Record<string, string | boolean> = { closure_gives_makeup: fd.get("closure_gives_makeup") === "on" };
  for (const k of ["whatsapp", "address", "instagram", "maps_url", "pix_key", "makeup_days", "makeup_month_limit", "cancel_limit_hours"]) p[k] = t(fd, k, 500);
  const pix = String(p.pix_key);
  if (pix) {
    if (ambiguousPixKey(pix)) return { error: "Esta chave Pix pode ser CPF ou celular. Se for celular, comece com +55. Se for CPF, use pontos e traço." };
    const key = normalizePixKey(pix);
    if (!key) return { error: "Confira a chave Pix: ela não parece válida. Use a chave aleatória, e-mail, celular com DDD, CPF ou CNPJ." };
    p.pix_key = ambiguousPixKey(key) ? pix : key; // guarda os pontos do CPF, para não perguntar de novo
  }
  const { error } = await sb.rpc("update_studio_info", { p });
  refresh();
  return error ? { error: "Não foi possível salvar. Confira os números." } : { ok: "Salvo." };
}
export async function enablePush(): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const host = (await headers()).get("host");
  const url = process.env.NEXT_PUBLIC_APP_URL || `https://${host}`;
  if (!url.startsWith("https://")) return { error: "As notificações só funcionam no endereço publicado (https)." };
  const k = await generatePushKeys();
  const { error } = await sb.rpc("init_push", { p_public: k.publicKey, p_private: k.privateJwk, p_secret: k.secret, p_url: url });
  refresh();
  return error ? { error: friendlyError(error.message) } : { ok: "Notificações ligadas. Agora ative também neste aparelho." };
}
