"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

export type ActionResult = { ok?: string; error?: string } | null;

/** Formulário com ação do servidor: mostra erro ou confirmação e, se pedido, limpa os campos depois de salvar. */
export function ActionForm({ action, children, className = "space-y-3", reset = false, onDone }: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>; children: React.ReactNode; className?: string; reset?: boolean; onDone?: () => void;
}) {
  const [state, run] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => { if (state?.ok) { if (reset) ref.current?.reset(); done.current?.(); } }, [state, reset]);
  return (
    <form ref={ref} action={run} className={className}>
      {children}
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-ok">{state.ok}</p>}
    </form>
  );
}
export function Submit({ children, className = "btn-primary w-full", pendingText = "Salvando…", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return <button {...rest} className={className} disabled={pending || rest.disabled}>{pending ? pendingText : children}</button>;
}
