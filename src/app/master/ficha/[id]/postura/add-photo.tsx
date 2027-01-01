"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, ZoomIn } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PHOTO_H, PHOTO_W, VIEWS, viewLabel, type PosturePhoto, type PostureView } from "@/lib/posture";
import { shortDate } from "@/lib/format";
import { useUnsaved } from "@/lib/nav-memory";

/** Escolhe a data e a posição, enquadra pelas guias e guarda na pasta privada. */
export function AddPhoto({ clientId, photos, today }: { clientId: string; photos: PosturePhoto[]; today: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState(today);
  const [view, setView] = useState<PostureView>("frente");
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useUnsaved(!!img);
  const has = (v: string) => photos.some((p) => p.taken_on === date && p.view === v);
  const drop = () => { if (img) URL.revokeObjectURL(img.src); setImg(null); };
  const pick = async (f: File) => {
    setErr(null); drop();
    const el = new Image(); el.src = URL.createObjectURL(f);
    try { await el.decode(); setImg(el); dialog.current?.showModal(); } catch { URL.revokeObjectURL(el.src); setErr("Não foi possível abrir essa imagem. Escolha uma foto em JPG ou PNG."); }
  };
  const save = async (blob: Blob) => {
    setBusy(true); setErr(null);
    try {
      const sb = supabaseBrowser(), box = sb.storage.from("postura"), path = `${clientId}/${crypto.randomUUID()}.jpg`;
      const up = await box.upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const { data: old, error } = await sb.rpc("save_posture_photo", { p_client: clientId, p_taken: date, p_view: view, p_path: path });
      if (error) { await box.remove([path]); throw error; }
      if (old) await box.remove([old]);
      dialog.current?.close(); router.refresh();
      const next = VIEWS.find(([k]) => k !== view && !has(k)); if (next) setView(next[0]); // já deixa a próxima posição escolhida
    } catch { setErr("Não foi possível guardar a foto. Confira a autorização e tente novamente."); }
    setBusy(false);
  };
  return (
    <section className="card space-y-4">
      <h2 className="font-serif text-2xl">Nova foto</h2>
      <div><label className="label" htmlFor="taken">Data da foto</label><input id="taken" type="date" className="input" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <fieldset><legend className="label">Posição</legend>
        <div className="grid grid-cols-2 gap-2">{VIEWS.map(([k, t]) => (
          <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`flex min-h-12 items-center justify-center gap-1.5 rounded-2xl border px-3 text-sm font-medium ${view === k ? "border-brand bg-brand text-brand-ink" : "border-line bg-card"}`}>{has(k) && <Check size={16} aria-label="já guardada" />}{t}</button>))}</div>
      </fieldset>
      <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Escolher foto de postura" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
      <button type="button" className="btn-primary h-14 w-full text-base" disabled={!date || date > today} onClick={() => input.current?.click()}><Camera size={19} aria-hidden /> {has(view) ? "Trocar esta foto" : "Tirar ou escolher foto"}</button>
      {has(view) && <p className="text-center text-sm text-muted">Já há uma foto {viewLabel(view).toLowerCase()} em {shortDate(date)}. A nova substitui a atual.</p>}
      {err && !img && <p role="alert" className="text-sm text-danger">{err}</p>}
      <details className="sz-details"><summary className="text-sm font-medium text-brand">Como tirar fotos que dá para comparar</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted"><li>Mesmo lugar, mesma distância e celular apoiado na altura do quadril.</li><li>Celular reto, sem inclinar. O corpo inteiro deve aparecer.</li><li>Fundo liso, roupa justa e pés na mesma marca no chão.</li></ul></details>
      <dialog ref={dialog} onClose={drop} onCancel={(e) => { if (busy) e.preventDefault(); }} aria-label="Enquadrar foto" className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-3xl bg-card p-5 text-center text-ink backdrop:bg-[#12233a]/75">
        <h2 className="font-serif text-2xl">{viewLabel(view)}, {date && shortDate(date)}</h2>
        <p className="mt-1 text-sm text-muted">Deixe o topo da cabeça na linha de cima e os pés na linha de baixo.</p>
        {img && <Frame key={img.src} img={img} busy={busy} onSave={save} onError={() => setErr("Não foi possível preparar a foto. Tente outra.")} />}
        {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
        <button type="button" className="btn mt-2 w-full text-muted" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button>
      </dialog>
    </section>
  );
}

const HEAD = 7, FEET = 94; // guias de enquadramento, em %

/** Move e aproxima por igual. Nunca estica nem gira, para não mudar a postura. */
function Frame({ img, busy, onSave, onError }: { img: HTMLImageElement; busy: boolean; onSave: (b: Blob) => void; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const contain = Math.min(PHOTO_W / img.naturalWidth, PHOTO_H / img.naturalHeight), cover = Math.max(PHOTO_W / img.naturalWidth, PHOTO_H / img.naturalHeight);
  const max = cover * 4;
  const [pos, setPos] = useState({ x: 0, y: 0, scale: cover });
  const limit = (v: number, size: number, frame: number) => { const m = Math.abs(size - frame) / 2; return Math.min(m, Math.max(-m, v)); };
  const move = (dx: number, dy: number, k = 1) => setPos((p) => {
    const scale = Math.min(max, Math.max(contain, p.scale * k)), r = scale / p.scale;
    return { scale, x: limit(p.x * r + dx, img.naturalWidth * scale, PHOTO_W), y: limit(p.y * r + dy, img.naturalHeight * scale, PHOTO_H) };
  });
  const paint = (c: HTMLCanvasElement, width: number) => {
    const g = c.getContext("2d"); if (!g) return;
    c.width = width; c.height = Math.round((width * PHOTO_H) / PHOTO_W);
    const s = width / PHOTO_W, w = img.naturalWidth * pos.scale * s, h = img.naturalHeight * pos.scale * s;
    g.imageSmoothingQuality = "high"; g.fillStyle = "#e9f0f8"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, (c.width - w) / 2 + pos.x * s, (c.height - h) / 2 + pos.y * s, w, h);
  };
  useEffect(() => { if (canvas.current) paint(canvas.current, 720); });
  const drag = (e: React.PointerEvent) => {
    const f = fingers.current, old = f.get(e.pointerId); if (!old) return;
    const now = { x: e.clientX, y: e.clientY }, other = [...f].find(([k]) => k !== e.pointerId)?.[1], u = PHOTO_W / canvas.current!.getBoundingClientRect().width;
    f.set(e.pointerId, now);
    const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other!.x, p.y - other!.y);
    move(((now.x - old.x) * u) / f.size, ((now.y - old.y) * u) / f.size, other ? gap(now) / Math.max(1, gap(old)) : 1);
  };
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };
  const done = () => { const c = document.createElement("canvas"); paint(c, PHOTO_W); c.toBlob((b) => (b ? onSave(b) : onError()), "image/jpeg", 0.88); };
  const STEP: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
  return (
    <>
      <div className="relative mx-auto mt-4 aspect-[3/4] w-full max-w-[calc((100dvh-20rem)*.75)] overflow-hidden rounded-2xl">
        <canvas ref={canvas} tabIndex={0} role="img" aria-label="Prévia da foto. Arraste ou use as setas para posicionar." className="size-full cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
          onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift}
          onKeyDown={(e) => { const s = STEP[e.key]; if (s) { e.preventDefault(); move(...s); } }} />
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 border-l-2 border-[#f0c95c] drop-shadow-[0_0_1px_rgba(0,0,0,.8)]" />
        {[HEAD, FEET].map((y) => <span key={y} aria-hidden className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-white drop-shadow-[0_0_1px_rgba(0,0,0,.95)]" style={{ top: `${y}%` }} />)}
      </div>
      <label className="mt-3 flex min-h-11 items-center gap-3 text-muted"><ZoomIn size={18} aria-hidden /><span className="sr-only">Aproximar</span>
        <input type="range" min={contain} max={max} step={contain / 100} value={pos.scale} onChange={(e) => move(0, 0, Number(e.target.value) / pos.scale)} className="h-11 flex-1 accent-brand" /></label>
      <button type="button" className="btn-primary mt-1 w-full" disabled={busy} onClick={done}>{busy ? "Guardando…" : "Guardar foto"}</button>
    </>
  );
}
