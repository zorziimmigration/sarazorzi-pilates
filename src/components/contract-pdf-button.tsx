"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { dateTimeBR } from "@/lib/studio";
import { cpfMask, fillContract, signerOf, type ContractData, type Signed } from "@/lib/contract";

export function ContractPdfButton({ term, signed, data, label = "Baixar em PDF", className = "btn-soft" }: {
  term: { version: number; title: string; body: string; published_at: string }; signed?: Signed | null; data?: ContractData; label?: string; className?: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const run = async () => {
    setState("busy");
    try {
      const { downloadTermPdf } = await import("@/lib/term-pdf");
      await downloadTermPdf({
        title: term.title, version: term.version, published: dateTimeBR(term.published_at).slice(0, 10),
        body: fillContract(term.body, signed?.snapshot ?? data ?? {}, signed ? signerOf(signed) : undefined),
        sign: signed ? { name: signed.signer_name, cpf: cpfMask(signed.signer_cpf), guardian: signed.is_guardian, at: dateTimeBR(signed.accepted_at), path: signed.signature, hash: signed.document_hash } : undefined,
      });
      setState("idle");
    } catch { setState("error"); }
  };
  return <button type="button" className={className} disabled={state === "busy"} onClick={run}><Download size={17} aria-hidden /> {state === "busy" ? "Gerando…" : state === "error" ? "Tentar de novo" : label}</button>;
}
