"use client";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { SignaturePad, signedEnough } from "@/components/signature-pad";
import { INTAKE_STATEMENT } from "@/lib/intake";
import { signIntake, type IntakeSignature } from "./actions";

export const signatureReady = (s: IntakeSignature) => s.name.trim().length >= 5 && signedEnough(s.path);

export function SignatureFields({ value, onChange }: { value: IntakeSignature; onChange: (s: IntakeSignature) => void }) {
  return (
    <section className="card space-y-5 ring-1 ring-gold/50">
      <div><h2 className="font-serif text-2xl">Sua assinatura</h2><p className="mt-1 text-sm leading-relaxed text-muted">{INTAKE_STATEMENT}</p></div>
      <div><label className="label" htmlFor="signer">Nome completo de quem assina</label><input id="signer" className="input" autoComplete="name" maxLength={200} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /></div>
      <label className="flex min-h-11 items-center gap-3.5"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={value.guardian} onChange={(e) => onChange({ ...value, guardian: e.target.checked })} />Sou responsável legal pelo aluno</label>
      <SignaturePad path={value.path} onChange={(path) => onChange({ ...value, path })} />
      <p className="text-sm text-muted">A data e a hora ficam registradas.</p>
    </section>
  );
}

/** Para quem respondeu antes de a assinatura existir. */
export function SignLater({ name }: { name: string }) {
  const [s, setS] = useState<IntakeSignature>({ name, guardian: false, path: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="space-y-3">
      <SignatureFields value={s} onChange={(v) => { setErr(null); setS(v); }} />
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <button type="button" className="btn-primary h-14 w-full text-base" disabled={busy || !signatureReady(s)}
        onClick={() => start(async () => { const r = await signIntake(s); if (r.error) setErr(r.error); })}><Check size={18} aria-hidden /> {busy ? "Assinando…" : "Assinar anamnese"}</button>
    </div>
  );
}
