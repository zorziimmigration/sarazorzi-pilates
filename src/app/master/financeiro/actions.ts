"use server";
import { requireRole } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/action-form";

function cents(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(raw)) throw new Error("Informe um valor válido.");
  const [whole, fraction = ""] = raw.replace(",", ".").split(".");
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(result) || result <= 0 || result > 100000000000) throw new Error("Valor fora do limite.");
  return result;
}
function date(value: FormDataEntryValue | null) {
  const raw = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new Error("Data inválida.");
  return raw;
}
export async function financeAction(_: {error?:string; ok?:string}, form: FormData): Promise<{error?:string; ok?:string}> {
  const { sb } = await requireRole("master");
  try {
    const kind = String(form.get("action"));
    let result;
    if (kind === "generate") result = await sb.rpc("finance_generate_month");
    else if (kind === "entry") result = await sb.rpc("finance_add_entry", {
      p_category: String(form.get("category")), p_description: String(form.get("description") ?? "").trim(),
      p_competence: date(form.get("competence")), p_due: date(form.get("due")), p_amount: cents(form.get("amount"))
    });
    else if (kind === "settle") result = await sb.rpc("finance_settle", {
      p_entry: String(form.get("entry")), p_amount: cents(form.get("amount")),
      p_paid_on: date(form.get("paid_on")), p_method: String(form.get("method"))
    });
    else if (kind === "fixed_add") {
      const day = Number(form.get("due_day"));
      if (!Number.isInteger(day) || day < 1 || day > 31) return {error:"Dia de vencimento inválido."};
      result = await sb.from("finance_fixed_expenses").insert({category_code:String(form.get("category")), description:String(form.get("description") ?? "").trim(), amount_cents:cents(form.get("amount")), due_day:day});
    }
    else if (kind === "fixed_toggle") result = await sb.from("finance_fixed_expenses").update({active:form.get("active")==="1"}).eq("id", String(form.get("id")));
    else if (kind === "fixed_generate") result = await sb.rpc("finance_generate_fixed", {p_month: date(form.get("month"))});
    else return {error:"Ação inválida."};
    if (result.error) return {error:"Não foi possível salvar. Confira os valores, datas e saldo pendente."};
    revalidatePath("/master/financeiro");
    return {ok:kind === "generate" ? result.data + " mensalidades geradas." : kind === "fixed_generate" ? result.data + " despesas fixas lançadas no mês." : "Registro salvo."};
  } catch (error) {
    return {error:error instanceof Error ? error.message : "Não foi possível salvar."};
  }
}

export async function answerPaymentReport(_: ActionResult, form: FormData): Promise<ActionResult> {
  const { sb } = await requireRole("master");
  const found = form.get("found") === "1";
  let amount: number | null = null;
  try { if (found) amount = cents(form.get("amount")); } catch (e) { return { error: (e as Error).message }; }
  const { error } = await sb.rpc("answer_payment_report", { p_id: String(form.get("id")), p_found: found, p_amount: amount });
  if (error?.message.includes("VALOR_INVALIDO")) return { error: "O valor é maior que o saldo da mensalidade. Confirme até o valor em aberto." };
  revalidatePath("/master", "layout");
  if (error?.message.includes("JA_CONFERIDO")) return { error: "Este aviso já foi conferido." };
  return error ? { error: "Não foi possível salvar. Tente novamente." } : { ok: found ? "Recebimento confirmado." : "Aluno avisado." };
}
