"use client";
import { useState } from "react";
import { ActionForm, Submit } from "@/components/action-form";
import { TermText } from "@/components/term-text";
import { fillContract } from "@/lib/contract";
import { useUnsaved } from "@/lib/nav-memory";
import { contractAction } from "../manage-actions";

const SAMPLE = { aluno: "Maria de Exemplo", semanal: 2, mensalidade: 38000, vencimento: 10, inicio: "2027-01-04" };
export function ContractEditor({ initial, version, plans }: { initial: string; version: number; plans: Record<string, number> }) {
  const [body, setBody] = useState(initial);
  const [tab, setTab] = useState<"ler" | "editar">("ler");
  const [saved, setSaved] = useState(initial);
  const [ask, setAsk] = useState(false);
  useUnsaved(body !== saved);
  const open = body.match(/\[(PREENCHER|CONFIRMAR)[^\]]*\]?/gi) ?? [];
  return (
    <section className="space-y-4">
      <div className="seg" role="tablist"><button role="tab" type="button" aria-selected={tab === "ler"} className="seg-item" onClick={() => setTab("ler")}>Ler como o aluno</button><button role="tab" type="button" aria-selected={tab === "editar"} className="seg-item" onClick={() => setTab("editar")}>Editar texto</button></div>
      {open.length > 0 && (
        <div className="card border-gold/45 bg-gold-soft"><p className="font-serif text-xl">{open.length === 1 ? "Falta revisar um ponto" : `Faltam ${open.length} pontos para revisar`}</p>
          <p className="mt-1 text-sm text-muted">Eles estão entre colchetes. PREENCHER é informação que falta; CONFIRMAR é uma sugestão nossa. Ajuste o texto e apague os colchetes.</p></div>)}
      <ActionForm action={contractAction} onDone={() => setSaved(body)} className="space-y-4">
        <input type="hidden" name="body" value={body} />
        {tab === "ler" ? <article className="card md:p-8"><TermText body={fillContract(body, { ...SAMPLE, mensalidade: plans["2"] ?? SAMPLE.mensalidade, planos: plans })} /></article> : (
          <div className="card" data-autosave><label className="label" htmlFor="contract">Linhas que começam com # viram títulos, e com ! ficam em destaque. Campos entre chaves, como {"{ALUNO}"}, são preenchidos sozinhos. {"{PLANO1X}"}, {"{PLANO2X}"} e {"{PLANO3X}"} usam os valores de Serviços.</label><textarea id="contract" rows={24} maxLength={30000} className="input h-auto py-3 leading-relaxed" value={body} onChange={(e) => { setBody(e.target.value); setAsk(false); }} /></div>)}
        {ask ? (
          <div className="card space-y-3"><p className="font-serif text-xl">Publicar a versão {version + 1}?</p><p className="text-sm text-muted">No próximo acesso, o contrato é a primeira tela de cada aluno. O resto do app só abre depois da assinatura.</p>
            <div><label className="label" htmlFor="note">O que mudou (opcional)</label><input id="note" name="note" maxLength={500} className="input" /></div>
            <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => setAsk(false)}>Voltar</button><Submit name="intent" value="publish" className="btn-primary flex-1" pendingText="Publicando…">Publicar</Submit></div></div>
        ) : <div className="flex gap-2"><Submit name="intent" value="draft" className="btn-soft flex-1">Salvar minuta</Submit><button type="button" className="btn-primary flex-1" disabled={open.length > 0} onClick={() => setAsk(true)}>Publicar</button></div>}
      </ActionForm>
    </section>
  );
}
