"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Eye, EyeOff, MessageCircle, ShieldCheck, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PostureCompare } from "@/components/posture-compare";
import { Pill } from "@/components/ui";
import { datesOf, viewLabel, type PosturePhoto } from "@/lib/posture";
import { firstName, friendlyError, shortDate } from "@/lib/format";
import { appLink } from "@/lib/app-link";
import { waLink } from "@/lib/wa";
import { AddPhoto } from "./add-photo";

type Msg = { t: string; bad?: boolean } | null;
const Note = ({ m }: { m: Msg }) => m && <p role={m.bad ? "alert" : "status"} className={`text-sm ${m.bad ? "text-danger" : "text-ok"}`}>{m.t}</p>;

/** Sem autorização em vigor: pedir ao aluno. */
export function AskConsent({ clientId, name, phone, entered, revoked }: { clientId: string; name: string; phone: string | null; entered: boolean; revoked: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const who = firstName(name.includes("@") ? "" : name);
  const ask = async () => {
    setBusy(true);
    const { error } = await supabaseBrowser().rpc("request_posture_consent", { p_client: clientId });
    setMsg(!error ? { t: "Pedido enviado pelo app." } : { bad: true, t: error.message.includes("LEMBRETE_RECENTE") ? "O pedido já foi enviado há menos de 12 horas." : friendlyError(error.message) });
    setBusy(false);
  };
  const whats = () => window.open(waLink(phone, `Olá${who ? `, ${who}` : ""}! Para registrar sua evolução com fotos de postura, preciso da sua autorização. Leia e, se concordar, assine pelo aplicativo:\n${appLink("/aluno/evolucao")}\n\nÉ opcional e não muda suas aulas.`), "_blank", "noopener");
  return (
    <section className="card space-y-4 ring-1 ring-gold/50">
      <div><h2 className="font-serif text-2xl">{revoked ? "Autorização retirada" : "Falta a autorização"}</h2>
        <p className="mt-1 leading-relaxed text-muted">{revoked ? "O aluno retirou a autorização. As fotos não aparecem mais e novas fotos ficam bloqueadas até ele assinar de novo." : "As fotos de postura só podem ser tiradas depois que o aluno assinar a autorização, no próprio app. É opcional e não bloqueia as aulas."}</p></div>
      <button type="button" className="btn-primary w-full" onClick={whats}><MessageCircle size={18} aria-hidden /> Pedir pelo WhatsApp</button>
      {entered && <button type="button" className="btn-soft w-full" disabled={busy} onClick={ask}><BellRing size={18} aria-hidden /> {busy ? "Enviando…" : "Pedir pelo app"}</button>}
      <Note m={msg} />
    </section>
  );
}

export function PostureStaff({ clientId, photos, allowed, today }: { clientId: string; photos: PosturePhoto[]; allowed: boolean; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const run = async (fn: () => Promise<string | null>) => { setBusy(true); setMsg(null); const e = await fn().catch(() => "Sem conexão. Tente novamente."); if (e) setMsg({ t: e, bad: true }); setAsk(null); setBusy(false); router.refresh(); };
  const share = (d: string, on: boolean) => run(async () => { const { error } = await supabaseBrowser().rpc("share_posture", { p_client: clientId, p_taken: d, p_shared: on }); return error ? friendlyError(error.message) : null; });
  // o arquivo sai antes do registro: se algo falhar, dá para tentar de novo
  const remove = (list: PosturePhoto[]) => run(async () => {
    const sb = supabaseBrowser(), { error } = await sb.storage.from("postura").remove(list.map((p) => p.path));
    if (error) return "Não foi possível apagar. Tente novamente.";
    for (const p of list) { const r = await sb.rpc("delete_posture_photo", { p_id: p.id }); if (r.error) return "Não foi possível apagar. Tente novamente."; }
    return null;
  });
  const dates = datesOf(photos).reverse();
  return (
    <>
      {allowed && photos.length > 0 && <PostureCompare photos={photos} onSaveLines={async (id, lines) => { const { error } = await supabaseBrowser().rpc("set_posture_lines", { p_id: id, p_lines: lines }); if (error) return friendlyError(error.message); router.refresh(); return null; }} />}
      {allowed && <AddPhoto clientId={clientId} photos={photos} today={today} />}
      {photos.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif text-2xl">Datas guardadas</h2>
          <ul className="card divide-y divide-line p-0">
            {dates.map((d) => {
              const list = photos.filter((p) => p.taken_on === d), on = list.every((p) => p.shared_with_student);
              return (
                <li key={d} className="space-y-3 px-5 py-4">
                  <div className="flex items-start justify-between gap-3"><div><p className="font-medium">{shortDate(d)}</p><p className="text-sm text-muted">{list.map((p) => viewLabel(p.view)).join(", ")}</p></div>{allowed && (on ? <Pill tone="ok">Aluno vê</Pill> : <Pill>Só o estúdio</Pill>)}</div>
                  {ask === d ? (
                    <div className="space-y-3 rounded-2xl bg-bg p-4"><p className="text-sm">{list.length === 1 ? "Apagar esta foto?" : "Escolha o que apagar."} Não dá para desfazer.</p>
                      {list.length > 1 && <div className="grid grid-cols-2 gap-2">{list.map((p) => <button key={p.id} type="button" className="btn border border-line px-2 text-sm text-danger" disabled={busy} onClick={() => remove([p])}>{viewLabel(p.view)}</button>)}</div>}
                      <div className="flex gap-2"><button type="button" className="btn flex-1" disabled={busy} onClick={() => setAsk(null)}>Voltar</button><button type="button" className="btn flex-1 bg-danger text-white" disabled={busy} onClick={() => remove(list)}>{busy ? "Apagando…" : list.length > 1 ? "Apagar todas" : "Apagar"}</button></div></div>
                  ) : (
                    <div className="flex gap-2">
                      {allowed && <button type="button" className="btn-soft flex-1 text-sm" disabled={busy} onClick={() => share(d, !on)}>{on ? <><EyeOff size={17} aria-hidden /> Esconder do aluno</> : <><Eye size={17} aria-hidden /> Mostrar ao aluno</>}</button>}
                      <button type="button" className={`btn text-danger ${allowed ? "size-12 px-0" : "flex-1 text-sm"}`} aria-label={`Apagar fotos de ${shortDate(d)}`} disabled={busy} onClick={() => setAsk(d)}><Trash2 size={17} aria-hidden />{!allowed && " Apagar fotos"}</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Note m={msg} />
        </section>
      )}
      <p className="flex gap-2 text-xs text-muted"><ShieldCheck size={15} className="shrink-0 text-accent" aria-hidden /> Fotos em pasta privada. Só a administração vê, e o aluno vê apenas as próprias, nas datas que você liberar.</p>
    </>
  );
}
