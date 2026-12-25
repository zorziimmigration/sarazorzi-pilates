import { brl, shortDate } from "@/lib/format";

export type ContractData = { aluno?: string | null; semanal?: number | null; mensalidade?: number | null; vencimento?: number | null; inicio?: string | null; planos?: Record<string, number> | null };
export type PlanOptions = { escolhido: boolean; aberto: boolean; atual: { semanal: number | null } | null; opcoes: { semanal: number | null; preco: number | null; combinado: boolean }[] };
export type Signed = { id: string; version: number; accepted_at: string; signer_name: string; signer_cpf: string; is_guardian: boolean; signature: string; snapshot: ContractData; document_hash: string };
export const SIGN_W = 320, SIGN_H = 140;
export const SIGNED_SELECT = "id, version, accepted_at, signer_name, signer_cpf, is_guardian, signature, snapshot, document_hash";

export const cpfMask = (v: string) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");

/** Troca os campos entre chaves pelos dados do aluno e pelos valores da tabela de planos. */
export function fillContract(body: string, d: ContractData, signer?: { name: string; cpf: string; guardian: boolean }) {
  const money = (c?: number | null, none = "valor vigente no estúdio") => (c != null ? brl(c).replace(/\u00a0/g, " ") : none);
  const base = d.planos?.["1"], left = base != null ? Math.round((base * 3) / 4) : null;
  const map: Record<string, string> = {
    ALUNO: d.aluno || "a informar",
    ASSINANTE: signer ? signer.name + (signer.guardian ? ", responsável legal" : "") : "a preencher na assinatura",
    CPF: signer ? cpfMask(signer.cpf) : "a preencher na assinatura",
    PLANO: d.semanal ? `${d.semanal}x por semana` : "a combinar com o estúdio",
    MENSALIDADE: money(d.mensalidade, "a combinar com o estúdio"),
    PLANO1X: money(base), PLANO2X: money(d.planos?.["2"]), PLANO3X: money(d.planos?.["3"]),
    // Exemplo da multa de 30%: plano de 4 aulas, faltando 3.
    EXEMPLOSALDO: money(left), EXEMPLOMULTA: money(left != null ? Math.round(left * 0.3) : null),
    VENCIMENTO: String(d.vencimento ?? 10),
    INICIO: d.inicio ? shortDate(d.inicio) : "a combinar",
  };
  return body.replace(/\{([A-Z0-9]+)\}/g, (all, k: string) => map[k] ?? all);
}
export const signerOf = (s: Signed) => ({ name: s.signer_name, cpf: s.signer_cpf, guardian: s.is_guardian });
