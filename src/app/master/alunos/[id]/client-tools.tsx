"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp, MessageCircle, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { brand } from "@/lib/brand";
import { firstName } from "@/lib/format";
import { appLink } from "@/lib/app-link";
import { waLink } from "@/lib/wa";
import { requestSignature, revokeMakeup, setStatus, toggleAccess } from "../actions";
import type { ActionResult } from "@/components/action-form";

export function InviteButton({ name, email, phone }: { name: string | null; email: string; phone: string | null }) {
  const send = () => window.open(waLink(phone, `Olá, ${firstName(name)}! Agora você acompanha e agenda suas aulas pelo aplicativo da ${brand.name}.\n\nAbra o link, informe seu e-mail (${email}) e instale o aplicativo no celular:\n${appLink("/entrar")}\n\nEsperamos por você!`), "_blank", "noopener");
  return <button className="btn-soft w-full" onClick={send}><MessageCircle size={18} aria-hidden /> Enviar convite do app pelo WhatsApp</button>;
}
export function RevokeButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  return ask ? <button className="btn h-11 px-3 text-sm text-danger" disabled={pending} onClick={() => start(async () => { await revokeMakeup(id); })}>Retirar?</button>
    : <button aria-label="Retirar reposição" className="btn size-11 px-0 text-muted" onClick={() => setAsk(true)}><Trash2 size={17} /></button>;
}
export function RenewButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const [res, setRes] = useState<ActionResult>(null);
  if (res) return <p role="status" className={`text-sm ${res.error ? "text-danger" : "text-ok"}`}>{res.error || res.ok}</p>;
  return ask ? (
    <div className="space-y-3 rounded-2xl bg-bg p-4"><p className="text-sm">O aluno só volta a agendar depois de assinar. As assinaturas anteriores continuam guardadas.</p><div className="flex gap-2"><button className="btn flex-1" onClick={() => setAsk(false)}>Voltar</button><button className="btn-primary flex-1" disabled={pending} onClick={() => start(async () => setRes(await requestSignature(id)))}>Pedir assinatura</button></div></div>
  ) : <button className="btn-soft w-full" onClick={() => setAsk(true)}>Pedir nova assinatura</button>;
}
export function ClientActions({ id, name, status, access }: { id: string; name: string; status: string; access: boolean }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState<"pausado" | "cancelado" | null>(null);
  const [res, setRes] = useState<ActionResult>(null);
  const go = (s: "ativo" | "pausado" | "cancelado") => start(async () => { const r = await setStatus(id, s); setRes(r); setAsk(null); });
  const ended = status === "cancelado" || status === "inativo";
  return (
    <section className="space-y-2" aria-label="Situação do aluno">
      {ask ? (
        <div className="card space-y-3"><p className="font-serif text-xl">{ask === "cancelado" ? `Encerrar o contrato de ${name}?` : `Pausar ${name}?`}</p>
          <p className="text-sm text-muted">{ask === "cancelado" ? "As próximas aulas saem da agenda, os horários fixos são liberados e o acesso ao app é desligado. O histórico fica guardado." : "As próximas aulas saem da agenda. Ao reativar, os horários fixos voltam, se ainda houver vaga."}</p>
          <div className="flex gap-2"><button className="btn flex-1" onClick={() => setAsk(null)}>Voltar</button><button className="btn flex-1 bg-danger text-white" disabled={pending} onClick={() => go(ask)}>{ask === "cancelado" ? "Encerrar contrato" : "Pausar"}</button></div></div>
      ) : (
        <div className="flex flex-wrap justify-center gap-1">
          {(ended || status === "pausado") && <button className="btn-soft" disabled={pending} onClick={() => go("ativo")}>Reativar aluno</button>}
          {!ended && <button className="btn text-muted" disabled={pending} onClick={() => start(() => toggleAccess(id, !access))}>{access ? "Bloquear acesso ao app" : "Liberar acesso ao app"}</button>}
          {!ended && status !== "pausado" && <button className="btn text-muted" onClick={() => setAsk("pausado")}>Pausar</button>}
          {!ended && <button className="btn text-danger" onClick={() => setAsk("cancelado")}>Encerrar contrato</button>}
        </div>
      )}
      {res?.error && <p role="alert" className="text-center text-sm text-danger">{res.error}</p>}
    </section>
  );
}
/** Contrato em papel ou PDF, guardado em pasta privada. */
export function ContractFile({ id, path }: { id: string; path: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const upload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024 || !["application/pdf", "image/jpeg", "image/png"].includes(file.type)) { setMsg({ t: "Envie um PDF ou uma foto de até 10 MB.", bad: true }); return; }
    setBusy(true); setMsg(null);
    const sb = supabaseBrowser(), next = `${id}/${crypto.randomUUID()}.${file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg"}`;
    const { error } = await sb.storage.from("contratos").upload(next, file, { contentType: file.type });
    const saved = error ? { error } : await sb.from("clients").update({ contract_path: next }).eq("id", id);
    if (saved.error) setMsg({ t: "Não foi possível enviar. Tente novamente.", bad: true });
    else { if (path) await sb.storage.from("contratos").remove([path]); setMsg({ t: "Arquivo guardado." }); router.refresh(); }
    setBusy(false);
  };
  const open = async () => {
    const tab = window.open("", "_blank");
    const { data } = await supabaseBrowser().storage.from("contratos").createSignedUrl(path!, 120);
    if (data && tab) tab.location.href = data.signedUrl; else { tab?.close(); setMsg({ t: "Não foi possível abrir o arquivo.", bad: true }); }
  };
  return (
    <section className="card space-y-3">
      <h2 className="font-serif text-2xl">Contrato em arquivo</h2>
      <p className="text-sm text-muted">{path ? "Há um arquivo guardado. Ao enviar outro, ele substitui o atual." : "Se o aluno assinou no papel, guarde aqui o PDF ou uma foto. Só a administração vê."}</p>
      <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" aria-label="Arquivo do contrato" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
      <div className="flex flex-wrap gap-2">{path && <button className="btn-primary" onClick={open}>Abrir arquivo</button>}<button className="btn-soft" disabled={busy} onClick={() => input.current?.click()}><FileUp size={17} aria-hidden /> {busy ? "Enviando…" : path ? "Substituir" : "Enviar arquivo"}</button></div>
      {msg && <p role={msg.bad ? "alert" : "status"} className={`text-sm ${msg.bad ? "text-danger" : "text-ok"}`}>{msg.t}</p>}
    </section>
  );
}
