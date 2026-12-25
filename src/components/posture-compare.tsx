"use client";
import { useEffect, useRef, useState } from "react";
import { Maximize2, Ruler, X } from "lucide-react";
import { PostureImage } from "@/components/posture-photo";
import { datesOf, viewLabel, VIEWS, type PostureLines, type PosturePhoto } from "@/lib/posture";
import { shortDate } from "@/lib/format";

/** Duas datas lado a lado, na mesma posição. Sem `onSaveLines`, é só leitura (tela do aluno). */
export function PostureCompare({ photos, onSaveLines }: { photos: PosturePhoto[]; onSaveLines?: (id: string, l: PostureLines) => Promise<string | null> }) {
  const views = VIEWS.filter(([k]) => photos.some((p) => p.view === k));
  const [view, setView] = useState<string>(views[0]?.[0] ?? "frente");
  const [pick, setPick] = useState<{ a?: string; b?: string }>({});
  const [show, setShow] = useState(true);
  const [open, setOpen] = useState<PosturePhoto | null>(null);
  const cur = views.some(([k]) => k === view) ? view : views[0]?.[0];
  const list = photos.filter((p) => p.view === cur), dates = datesOf(list);
  const a = dates.includes(pick.a ?? "") ? pick.a! : dates[0];
  const b = dates.includes(pick.b ?? "") ? pick.b! : dates[dates.length - 1];
  if (!list.length) return null;
  const side = (k: "a" | "b", label: string, d: string) => {
    const p = list.find((x) => x.taken_on === d)!;
    return (
      <figure className="min-w-0">
        <figcaption className="mb-2">
          <label className="block text-xs text-muted" htmlFor={`d-${k}`}>{label}</label>
          <select id={`d-${k}`} className="h-11 w-full min-w-0 rounded-xl border border-line bg-card px-2" value={d} onChange={(e) => setPick({ a, b, [k]: e.target.value })}>
            {dates.map((x) => <option key={x} value={x}>{shortDate(x)}</option>)}
          </select>
        </figcaption>
        <button type="button" className="relative block w-full rounded-2xl focus-visible:outline-2 focus-visible:outline-brand" onClick={() => setOpen(p)} aria-label={`Ampliar foto de ${shortDate(d)}`}>
          <PostureImage photo={p} show={show} />
          <span className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-[#14243b]/60 text-white" aria-hidden><Maximize2 size={15} /></span>
        </button>
      </figure>
    );
  };
  return (
    <section className="card space-y-4" aria-label="Comparação de postura">
      {views.length > 1 && <div className="-mx-1 overflow-x-auto px-1"><div className="seg min-w-max" role="tablist" aria-label="Posição">
        {views.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={k === cur} className="seg-item whitespace-nowrap" onClick={() => setView(k)}>{t}</button>)}
      </div></div>}
      {dates.length > 1
        ? <div className="grid grid-cols-2 gap-3">{side("a", "Antes", a)}{side("b", "Depois", b)}</div>
        : <div className="mx-auto max-w-xs space-y-3">{side("a", "Data", a)}<p className="text-center text-sm text-muted">A comparação aparece quando houver outra data nesta posição.</p></div>}
      <button type="button" aria-pressed={show} className="btn-soft w-full" onClick={() => setShow(!show)}><Ruler size={17} aria-hidden /> {show ? "Esconder linhas" : "Mostrar linhas"}</button>
      <p className="text-xs text-muted">As linhas são só uma referência visual, desenhadas por cima da foto. A imagem não é alterada.</p>
      {open && <Zoom key={open.id} photo={open} show={show} onSave={onSaveLines} onClose={() => setOpen(null)} />}
    </section>
  );
}

function Zoom({ photo, show, onSave, onClose }: { photo: PosturePhoto; show: boolean; onSave?: (id: string, l: PostureLines) => Promise<string | null>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [lines, setLines] = useState(photo.lines);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { const d = ref.current; if (!d?.open) d?.showModal(); }, []);
  const save = async () => { setBusy(true); setErr(null); const e = await onSave!(photo.id, lines); setBusy(false); if (e) setErr(e); else ref.current?.close(); };
  return (
    <dialog ref={ref} onClose={onClose} aria-label={`${viewLabel(photo.view)}, ${shortDate(photo.taken_on)}`} className="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-3xl bg-card p-4 text-ink backdrop:bg-[#12233a]/75">
      <div className="mb-3 flex items-center justify-between gap-3"><p><span className="font-serif text-2xl">{viewLabel(photo.view)}</span><span className="block text-sm text-muted">{shortDate(photo.taken_on)}</span></p>
        <button type="button" className="btn size-11 px-0 text-muted" aria-label="Fechar" onClick={() => ref.current?.close()}><X size={20} /></button></div>
      <PostureImage photo={photo} lines={lines} show={show || !!onSave} onLines={onSave ? setLines : undefined} className="mx-auto max-w-[calc((100dvh-15rem)*.75)]" />
      {onSave && <div className="mt-3 space-y-2">
        <p className="text-center text-sm text-muted">Arraste os botões dourados para ajustar as linhas.</p>
        {err && <p role="alert" className="text-center text-sm text-danger">{err}</p>}
        <button type="button" className="btn-primary w-full" disabled={busy} onClick={save}>{busy ? "Salvando…" : "Salvar linhas"}</button>
      </div>}
    </dialog>
  );
}
