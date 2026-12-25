"use client";
import { scrollToTop } from "@/lib/page-scroll";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SignaturePad } from "@/components/signature-pad";
import { friendlyError } from "@/lib/format";
import { cpfMask, type ContractData } from "@/lib/contract";

export function SignForm({ version, name, data }: { version: number; name: string; data: ContractData }) {
  const [signer, setSigner] = useState(name);
  const [cpf, setCpf] = useState("");
  const [guardian, setGuardian] = useState(false);
  const [agree, setAgree] = useState(false);
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const ready = signer.trim().length >= 5 && cpf.replace(/\D/g, "").length === 11 && agree && path.length > 60;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); setErr(null);
    const { error } = await supabaseBrowser().rpc("sign_term", { p_version: version, p_name: signer, p_cpf: cpf, p_guardian: guardian, p_signature: path.trim(), p_seen: data });
    if (error) { setErr(friendlyError(error.message)); setBusy(false); if (error.message.startsWith("TERMO_ATUALIZADO")) router.refresh(); return; }
    router.refresh();
    scrollToTop("smooth");
  };
  return (
    <form onSubmit={submit} className="card space-y-5 ring-1 ring-gold/50">
      <h2 className="font-serif text-3xl">Assinatura</h2>
      <div><label className="label" htmlFor="signer">Nome completo de quem assina</label><input id="signer" className="input" autoComplete="name" required value={signer} onChange={(e) => setSigner(e.target.value)} /></div>
      <div><label className="label" htmlFor="cpf">CPF</label><input id="cpf" className="input" inputMode="numeric" required value={cpf} onChange={(e) => setCpf(cpfMask(e.target.value))} placeholder="000.000.000-00" /></div>
      <label className="flex min-h-11 items-center gap-3.5"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} />Sou responsável legal pelo aluno</label>
      <SignaturePad path={path} onChange={setPath} />
      <label className="flex min-h-11 items-center gap-3.5 rounded-2xl bg-gold-soft px-4 py-3.5"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span className="font-medium">Li e concordo com as regras do Studio Sara Zorzi.</span></label>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <button className="btn-primary h-14 w-full text-base" disabled={!ready || busy}>{busy ? "Assinando…" : "Assinar contrato"}</button>
      <p className="text-sm text-muted">Guardamos seu nome, CPF, a assinatura, a data e a versão do contrato. Você pode baixar sua cópia quando quiser.</p>
    </form>
  );
}
