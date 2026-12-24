import { brl, shortDate } from "@/lib/format";

export type ContractData = { aluno?: string | null; semanal?: number | null; mensalidade?: number | null; vencimento?: number | null; inicio?: string | null };
export type Signed = { id: string; version: number; accepted_at: string; signer_name: string; signer_cpf: string; is_guardian: boolean; signature: string; snapshot: ContractData; document_hash: string };
export const SIGN_W = 320, SIGN_H = 140;
export const SIGNED_SELECT = "id, version, accepted_at, signer_name, signer_cpf, is_guardian, signature, snapshot, document_hash";

export const cpfMask = (v: string) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");

/** Troca os campos entre chaves pelos dados do aluno. */
export function fillContract(body: string, d: ContractData, signer?: { name: string; cpf: string; guardian: boolean }) {
  const map: Record<string, string> = {
    ALUNO: d.aluno || "a informar",
    ASSINANTE: signer ? signer.name + (signer.guardian ? ", responsável legal" : "") : "a preencher na assinatura",
    CPF: signer ? cpfMask(signer.cpf) : "a preencher na assinatura",
    PLANO: d.semanal ? `${d.semanal}x por semana` : "a combinar com o estúdio",
    MENSALIDADE: d.mensalidade != null ? brl(d.mensalidade).replace(/\u00a0/g, " ") : "a combinar com o estúdio",
    VENCIMENTO: String(d.vencimento ?? 10),
    INICIO: d.inicio ? shortDate(d.inicio) : "a combinar",
  };
  return body.replace(/\{([A-Z]+)\}/g, (all, k: string) => map[k] ?? all);
}
export const signerOf = (s: Signed) => ({ name: s.signer_name, cpf: s.signer_cpf, guardian: s.is_guardian });
