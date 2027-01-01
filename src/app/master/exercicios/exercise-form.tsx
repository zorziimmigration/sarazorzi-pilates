"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Video } from "lucide-react";
import { ExerciseVideo } from "@/components/exercise-video";
import { PageHeader } from "@/components/ui";
import { EXERCISE_AREAS, VIDEO_MAX_S, type Exercise } from "@/lib/exercises";
import { useUnsaved } from "@/lib/nav-memory";
import { supabaseBrowser } from "@/lib/supabase/client";
import { prepareVideo, putFile, VIDEO_MIME, VideoError, type ReadyVideo } from "@/lib/video";
import { saveExercise, type VideoFields } from "./actions";

type Picked = ReadyVideo & { url: string; cover: string | null };
const free = (v: Picked | null) => { if (v) { URL.revokeObjectURL(v.url); if (v.cover) URL.revokeObjectURL(v.cover); } };

export function ExerciseForm({ e, onClose }: { e: Exercise | null; onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null), current = useRef<Picked | null>(null), turn = useRef(0);
  const [video, setVideo] = useState<Picked | null>(null);
  const [removed, setRemoved] = useState(false);
  const [step, setStep] = useState<{ text: string; n: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsaved(!!video || removed || !!step);
  useEffect(() => () => { turn.current = -1; free(current.current); }, []);
  const swap = (v: Picked | null) => { free(current.current); current.current = v; setVideo(v); };

  const pick = async (f: File) => {
    const mine = ++turn.current;
    setErr(null); setStep({ text: "Preparando o vídeo", n: 0 });
    try {
      const v = await prepareVideo(f, VIDEO_MAX_S, (n) => { if (turn.current === mine) setStep({ text: "Preparando o vídeo", n }); });
      if (turn.current !== mine) return;
      swap({ ...v, url: URL.createObjectURL(v.blob), cover: v.poster && URL.createObjectURL(v.poster) }); setRemoved(false);
    } catch (x) { if (turn.current === mine) setErr(x instanceof VideoError ? x.message : "Não foi possível preparar o vídeo. Tente de novo."); }
    if (turn.current === mine) setStep(null);
  };

  const submit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget), get = (k: string) => String(fd.get(k) ?? "");
    setErr(null); setSaving(true);
    const box = supabaseBrowser().storage.from("exercicios"), sent: string[] = [];
    try {
      let fields: VideoFields | undefined = removed ? { video_path: null, poster_path: null, video_s: null, video_ratio: null } : undefined;
      if (video) {
        const send = async (name: string, body: Blob, type: string, show?: boolean) => {
          const { data, error } = await box.createSignedUploadUrl(name);
          if (error) throw error;
          await putFile(data.signedUrl, body, type, show ? (n) => setStep({ text: "Enviando o vídeo", n }) : undefined);
          sent.push(name);
          return name;
        };
        setStep({ text: "Enviando o vídeo", n: 0 });
        const video_path = await send(`${crypto.randomUUID()}.${video.ext}`, video.blob, VIDEO_MIME[video.ext], true);
        const poster_path = video.poster && await send(`${crypto.randomUUID()}.jpg`, video.poster, "image/jpeg");
        fields = { video_path, poster_path, video_s: video.seconds, video_ratio: video.ratio };
      }
      const r = await saveExercise(e?.id ?? null, { title: get("title"), area: get("area"), instructions: get("instructions") }, fields);
      if (r?.error) { setErr(r.error); if (sent.length) await box.remove(sent); }
      else {
        const old = fields ? [e?.video_path, e?.poster_path].filter((x): x is string => !!x) : [];
        if (old.length) await box.remove(old);
        router.refresh(); onClose();
        return;
      }
    } catch {
      if (sent.length) await box.remove(sent).catch(() => {});
      setErr("Não foi possível enviar. Confira a conexão e tente de novo.");
    }
    setStep(null); setSaving(false);
  };

  const src = video ? video.url : removed ? null : e?.video_path ?? null;
  return (
    <div className="space-y-5">
      <PageHeader title={e ? "Editar exercício" : "Novo exercício"} />
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <section className="card space-y-4" aria-label="Vídeo">
          {src ? <ExerciseVideo key={src} src={src} poster={video ? video.cover : e?.poster_path ?? null} title={e?.title ?? "novo exercício"} seconds={video ? video.seconds : e?.video_s} ratio={video ? video.ratio : e?.video_ratio} />
            : !step && (
              <button type="button" onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed border-gold bg-gold-soft px-5 py-10 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-gradient-to-br from-[#ecd59b] to-[#c9a352] text-[#2a2008]" aria-hidden><Video size={24} /></span>
                <span className="font-serif text-xl">Gravar ou escolher vídeo</span>
                <span className="text-sm text-muted">Até {VIDEO_MAX_S / 60} minutos. O app deixa o vídeo leve antes de enviar.</span>
              </button>)}
          {step && (
            <div role="status" className="rounded-2xl bg-brand-soft p-4">
              <p className="flex justify-between gap-3 font-medium"><span>{step.text}</span><span aria-hidden>{Math.round(step.n * 100)}%</span></p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-card" aria-hidden><div className="h-full rounded-full bg-gradient-to-r from-[#c9a352] to-[#ecd59b] transition-[width] duration-300" style={{ width: `${Math.max(3, step.n * 100)}%` }} /></div>
              <p className="mt-2 text-sm text-muted">Deixe esta tela aberta até terminar.</p>
            </div>)}
          {src && !step && <div className="flex gap-2"><button type="button" className="btn-soft flex-1" onClick={() => input.current?.click()}>Trocar vídeo</button><button type="button" className="btn text-danger" onClick={() => { swap(null); setRemoved(!!e?.video_path); }}>Remover</button></div>}
          <input ref={input} type="file" accept="video/*" className="hidden" aria-label="Escolher vídeo" onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ""; if (f) void pick(f); }} />
        </section>
        <section className="card space-y-4" aria-label="Dados do exercício">
          <div><label className="label" htmlFor="title">Nome</label><input id="title" name="title" required maxLength={120} className="input" defaultValue={e?.title} /></div>
          <div><label className="label" htmlFor="area">Tipo (opcional)</label><select id="area" name="area" className="input" defaultValue={e?.area ?? ""}><option value="">Sem tipo</option>{EXERCISE_AREAS.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div><label className="label" htmlFor="instructions">Como fazer</label><textarea id="instructions" name="instructions" rows={5} maxLength={2000} className="input h-auto py-3" defaultValue={e?.instructions ?? ""} placeholder="Escreva como explicaria na aula" /></div>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <button className="btn-primary w-full" disabled={saving || !!step}>{saving ? "Salvando…" : "Salvar exercício"}</button>
        </section>
      </form>
    </div>
  );
}
