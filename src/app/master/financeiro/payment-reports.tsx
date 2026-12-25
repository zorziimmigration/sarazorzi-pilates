"use client";
import { useEffect, useRef, useState } from "react";
import { HandCoins } from "lucide-react";
import { ActionForm, Submit } from "@/components/action-form";
import { Avatar, SectionTitle } from "@/components/ui";
import { answerPaymentReport } from "./actions";

export type PaymentReport = { id: string; name: string; month: string; when: string; due: string };
export function PaymentReports({ items }: { items: PaymentReport[] }) {
  const ref = useRef<HTMLElement>(null);
  // O aviso abre a tela em #conferir. A lista só existe depois de carregar, então a rolagem é feita aqui.
  useEffect(() => { if (location.hash === "#conferir") ref.current?.scrollIntoView({ block: "start" }); }, []);
  return (
    <section ref={ref} id="conferir" className="scroll-mt-28">
      <SectionTitle icon={<HandCoins />}>Pagamentos a conferir</SectionTitle>
      <ul className="space-y-3">{items.map((i) => <li key={i.id} className="card ring-1 ring-gold/50"><Item i={i} /></li>)}</ul>
    </section>
  );
}
function Item({ i }: { i: PaymentReport }) {
  const [missing, setMissing] = useState(false);
  return (
    <>
      <div className="flex items-center gap-3.5"><Avatar name={i.name} /><div className="min-w-0"><p className="font-medium leading-snug">{i.name}</p><p className="text-sm text-muted">Mensalidade de {i.month}. Avisou em {i.when}.</p></div></div>
      {missing ? (
        <ActionForm action={answerPaymentReport} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={i.id} /><input type="hidden" name="found" value="0" />
          <p className="text-sm">O aluno recebe um aviso pedindo o comprovante. A mensalidade continua em aberto.</p>
          <div className="grid grid-cols-2 gap-3"><button type="button" className="btn-soft" onClick={() => setMissing(false)}>Voltar</button><Submit pendingText="Avisando…">Avisar</Submit></div>
        </ActionForm>
      ) : (
        <ActionForm action={answerPaymentReport} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={i.id} /><input type="hidden" name="found" value="1" />
          <label className="label">Valor que entrou no banco (R$)<input className="input mt-1.5" name="amount" inputMode="decimal" defaultValue={i.due} required /></label>
          <Submit pendingText="Confirmando…">Confirmar recebimento</Submit>
          <button type="button" className="btn w-full text-muted" onClick={() => setMissing(true)}>Não encontrei este pagamento</button>
        </ActionForm>
      )}
    </>
  );
}
