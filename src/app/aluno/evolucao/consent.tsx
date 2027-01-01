"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SignaturePad, signedEnough } from "@/components/signature-pad";
import { friendlyError } from "@/lib/format";
import { useUnsaved } from "@/lib/nav-memory";

/** Autorização das fotos: opcional, lida e assinada pelo próprio aluno. */
export function Consent({ text, name }: { text: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [signer, setSigner] = useState(name);
  const [guardian, setGuardian] = useState(false);
  const [path, setPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsaved(!!path);
  const sign = async () => {
    setBusy(true); setErr(null);
    const { error } = await supabaseBrowser().rpc("sign_posture_consent", { p_name: signer, p_guardian: guardian, p_signature: path.trim() });
    if (error) { setErr(friendlyError(error.message)); setBusy(false); return; }
    setPath(""); router.refresh();
  };
  if (!open) return (
    <div className="card space-y-4"><p className="leading-relaxed">Com a sua autorização, a Sara pode registrar fotos da sua postura para comparar o antes e o depois. É opcional.</p><button type="button" className="btn-soft w-full" onClick={() => setOpen(true)}>Ler a autorização</button></div>
  );
  return (
    <div className="card space-y-5 ring-1 ring-gold/50">
      <h3 className="font-serif text-2xl">Autorização para fotos</h3>
      <p className="whitespace-pre-line leading-relaxed">{text}</p>
      <div><label className="label" htmlFor="signer">Nome completo de quem assina</label><input id="signer" className="input" autoComplete="name" maxLength={200} value={signer} onChange={(e) => setSigner(e.target.value)} /></div>
      <label className="flex min-h-11 items-center gap-3.5"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} />Sou responsável legal pelo aluno</label>
      <SignaturePad path={path} onChange={setPath} />
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="space-y-2"><button type="button" className="btn-primary h-14 w-full text-base" disabled={busy || signer.trim().length < 5 || !signedEnough(path)} onClick={sign}>{busy ? "Assinando…" : "Autorizar e assinar"}</button>
        <button type="button" className="btn w-full text-muted" disabled={busy} onClick={() => { setPath(""); setOpen(false); }}>Agora não</button></div>
    </div>
  );
}

export function Revoke() {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => { setBusy(true); const { error } = await supabaseBrowser().rpc("revoke_posture_consent"); setBusy(false); if (error) setErr(friendlyError(error.message)); else router.refresh(); };
  if (!ask) return <button type="button" className="min-h-11 text-sm font-medium text-danger underline" onClick={() => setAsk(true)}>Retirar autorização</button>;
  return (
    <div className="space-y-3 rounded-2xl bg-bg p-4"><p className="text-sm leading-relaxed">As fotos deixam de aparecer para você e para a Sara, também nos relatórios do app. Para apagá-las de vez, peça ao estúdio.</p>
      <div className="flex gap-2"><button type="button" className="btn flex-1" disabled={busy} onClick={() => setAsk(false)}>Voltar</button><button type="button" className="btn flex-1 bg-danger text-white" disabled={busy} onClick={go}>{busy ? "Retirando…" : "Retirar"}</button></div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}</div>
  );
}
