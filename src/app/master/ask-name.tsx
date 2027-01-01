"use client";
import { useActionState } from "react";
import { saveMyName } from "./name-action";

/** Aparece uma vez, para quem ainda não tem nome na conta. */
export function AskName() {
  const [state, action, pending] = useActionState(saveMyName, null);
  return (
    <form action={action} className="card space-y-3">
      <label className="label mb-0" htmlFor="my_name">Como quer ser chamado no app?</label>
      <div className="flex gap-2"><input id="my_name" name="name" className="input min-w-0 flex-1" autoComplete="given-name" maxLength={60} required placeholder="Seu nome" /><button className="btn-primary shrink-0" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button></div>
      {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
