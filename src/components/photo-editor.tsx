"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ZoomIn } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui";

const VIEW = 264, OUT = 400; // recorte na tela e foto final, em pixels
type Pos = { x: number; y: number; zoom: number };

/** Foto do aluno com troca, recorte e remoção. Usada pelo próprio aluno e pela administração. */
export function PhotoEditor({ id, name, path, size = "lg", own = false }: { id: string; name: string | null; path: string | null; size?: "lg" | "xl"; own?: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const drop = () => { if (img) URL.revokeObjectURL(img.src); setImg(null); };
  const open = () => { setErr(null); if (path) dialog.current?.showModal(); else input.current?.click(); };
  const pick = async (f: File) => {
    setErr(null); drop();
    const el = new Image(); el.src = URL.createObjectURL(f);
    try { await el.decode(); setImg(el); } catch { URL.revokeObjectURL(el.src); setErr("Não foi possível abrir essa imagem. Escolha uma foto em JPG ou PNG."); }
    if (!dialog.current?.open) dialog.current?.showModal();
  };
  const save = async (blob: Blob | null) => {
    setBusy(true); setErr(null);
    try {
      const sb = supabaseBrowser(), box = sb.storage.from("fotos"), next = blob && `${id}/${crypto.randomUUID()}.jpg`;
      if (next) { const { error } = await box.upload(next, blob, { contentType: "image/jpeg" }); if (error) throw error; }
      const { data: old, error } = await sb.rpc("set_client_photo", { p_client: id, p_path: next });
      if (error) { if (next) await box.remove([next]); throw error; }
      if (old) await box.remove([old]);
      dialog.current?.close(); router.refresh();
    } catch { setErr("Não foi possível salvar a foto. Tente novamente."); }
    setBusy(false);
  };

  return (
    <>
      <button type="button" onClick={open} className="relative shrink-0 rounded-full" aria-label={`${path ? "Trocar" : "Adicionar"} ${own ? "minha foto" : `foto de ${name || "aluno"}`}`}>
        <Avatar name={name} photo={path} size={size} />
        <span className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#ecd59b] to-[#c9a352] text-[#2a2008] ring-2 ring-card" aria-hidden><Camera size={16} /></span>
      </button>
      <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Escolher foto" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
      <dialog ref={dialog} onClose={drop} onCancel={(e) => { if (busy) e.preventDefault(); }} aria-label="Foto do perfil" className="m-auto w-[min(23rem,calc(100vw-2rem))] rounded-3xl bg-card p-6 text-center text-ink backdrop:bg-[#12233a]/60">
        <h2 className="font-serif text-2xl">{img ? "Ajuste a foto" : own ? "Sua foto" : "Foto do aluno"}</h2>
        {img ? <Crop key={img.src} img={img} busy={busy} onSave={save} onError={() => setErr("Não foi possível preparar a foto. Tente outra.")} /> : path && <span className="mt-5 inline-block"><Avatar name={name} photo={path} size="xl" /></span>}
        {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}
        <div className="mt-4 space-y-2">
          <button type="button" className={img ? "btn w-full" : "btn-primary w-full"} disabled={busy} onClick={() => input.current?.click()}>{img || path ? "Escolher outra foto" : "Escolher foto"}</button>
          {!img && path && <button type="button" className="btn w-full text-danger" disabled={busy} onClick={() => save(null)}>{busy ? "Removendo…" : "Remover foto"}</button>}
          <button type="button" className="btn w-full text-muted" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button>
        </div>
        <p className="mt-2 text-xs text-muted">{own ? "Só você e a equipe do estúdio veem sua foto." : "Só o próprio aluno e a equipe do estúdio veem a foto."}</p>
      </dialog>
    </>
  );
}

function Crop({ img, busy, onSave, onError }: { img: HTMLImageElement; busy: boolean; onSave: (b: Blob) => void; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [pos, setPos] = useState<Pos>({ x: 0, y: 0, zoom: 1 });
  const cover = VIEW / Math.min(img.naturalWidth, img.naturalHeight);
  // A foto sempre cobre o círculo: o deslocamento para na borda.
  const move = (dx: number, dy: number, k = 1) => setPos((p) => {
    const zoom = Math.min(4, Math.max(1, p.zoom * k)), r = zoom / p.zoom;
    const mx = (img.naturalWidth * cover * zoom - VIEW) / 2, my = (img.naturalHeight * cover * zoom - VIEW) / 2;
    return { zoom, x: Math.min(mx, Math.max(-mx, p.x * r + dx)), y: Math.min(my, Math.max(-my, p.y * r + dy)) };
  });
  const paint = (c: HTMLCanvasElement, side: number) => {
    const g = c.getContext("2d"); if (!g) return;
    c.width = c.height = side;
    const s = side / VIEW, w = img.naturalWidth * cover * pos.zoom * s, h = img.naturalHeight * cover * pos.zoom * s;
    g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, side, side);
    g.drawImage(img, (side - w) / 2 + pos.x * s, (side - h) / 2 + pos.y * s, w, h);
  };
  useEffect(() => { if (canvas.current) paint(canvas.current, VIEW * Math.min(3, window.devicePixelRatio || 1)); });
  const drag = (e: React.PointerEvent) => {
    const f = fingers.current, old = f.get(e.pointerId); if (!old) return;
    const now = { x: e.clientX, y: e.clientY }, other = [...f].find(([k]) => k !== e.pointerId)?.[1];
    f.set(e.pointerId, now);
    const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other!.x, p.y - other!.y);
    move((now.x - old.x) / f.size, (now.y - old.y) / f.size, other ? gap(now) / Math.max(1, gap(old)) : 1);
  };
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };
  const done = () => { const c = document.createElement("canvas"); paint(c, OUT); c.toBlob((b) => (b ? onSave(b) : onError()), "image/jpeg", 0.86); };
  const STEP: Record<string, [number, number]> = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
  return (
    <>
      <canvas ref={canvas} tabIndex={0} role="img" aria-label="Prévia da foto. Arraste ou use as setas para posicionar." style={{ width: VIEW, height: VIEW }}
        className="mx-auto mt-5 cursor-grab touch-none rounded-full ring-2 ring-gold ring-offset-4 ring-offset-card active:cursor-grabbing"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
        onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift}
        onKeyDown={(e) => { const s = STEP[e.key]; if (s) { e.preventDefault(); move(...s); } }} />
      <label className="mt-5 flex min-h-11 items-center gap-3 text-muted"><ZoomIn size={18} aria-hidden /><span className="sr-only">Aproximar</span>
        <input type="range" min={1} max={4} step={0.01} value={pos.zoom} onChange={(e) => move(0, 0, Number(e.target.value) / pos.zoom)} className="h-11 flex-1 accent-brand" /></label>
      <button type="button" className="btn-primary mt-2 w-full" disabled={busy} onClick={done}>{busy ? "Salvando…" : "Salvar foto"}</button>
    </>
  );
}
