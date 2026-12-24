"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eraser } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/format";
import { cpfMask, SIGN_H, SIGN_W } from "@/lib/contract";

export function SignForm({ version, name }: { version: number; name: string }) {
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
    const { error } = await supabaseBrowser().rpc("sign_term", { p_version: version, p_name: signer, p_cpf: cpf, p_guardian: guardian, p_signature: path.trim() });
    if (error) { setErr(friendlyError(error.message)); setBusy(false); return; }
    router.refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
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
function SignaturePad({ path, onChange }: { path: string; onChange: (p: string) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const cur = useRef(path);
  const point = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect(), f = (v: number, max: number) => String(Math.round(Math.min(max, Math.max(0, v)) * 10) / 10);
    return `${f(((e.clientX - r.left) / r.width) * SIGN_W, SIGN_W)} ${f(((e.clientY - r.top) / r.height) * SIGN_H, SIGN_H)}`;
  };
  const add = (s: string) => { if (cur.current.length + s.length > 29000) return; cur.current += s; onChange(cur.current); };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between"><span className="text-sm text-muted" id="pad-label">Assine com o dedo ou o mouse</span>{path && <button type="button" className="btn h-11 px-3 text-sm text-muted" onClick={() => { cur.current = ""; onChange(""); }}><Eraser size={16} aria-hidden /> Limpar</button>}</div>
      <svg ref={svg} viewBox={`0 0 ${SIGN_W} ${SIGN_H}`} role="img" aria-labelledby="pad-label" className="w-full cursor-crosshair touch-none select-none rounded-2xl border border-line bg-bg"
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const p = point(e); add(`M ${p} L ${p} `); }}
        onPointerMove={(e) => { if (drawing.current) add(`L ${point(e)} `); }}
        onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }}>
        <line x1={24} x2={SIGN_W - 24} y1={108} y2={108} stroke="var(--gold)" strokeWidth={1} strokeDasharray="3 4" />
        <path d={path || undefined} fill="none" stroke="var(--brand-deep)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
