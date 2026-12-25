"use client";
import { useEffect, useRef, useState } from "react";
import type { SpineScene } from "./spine-scene";

const REGIONS = [
  { n: "5", name: "lombares", text: "A base. Sustentam o peso do tronco e começam o movimento.", from: 0.13, to: 0.34 },
  { n: "12", name: "torácicas", text: "Ligadas às costelas. Acompanham cada respiração.", from: 0.36, to: 0.59 },
  { n: "7", name: "cervicais", text: "As menores e mais móveis. A cabeça é sempre a última a subir.", from: 0.61, to: 0.8 },
];
const fade = (p: number, from: number, to: number) => Math.min(1, Math.max(0, Math.min((p - from) / 0.035, (to - p) / 0.035)));

/** Abertura do site: a coluna desenrola conforme a página rola, como no exercício. */
export function Spine({ children, ending }: { children: React.ReactNode; ending: React.ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const el = section.current!, cv = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const panels = [...el.querySelectorAll<HTMLElement>(".site-panel")];
    let scene: SpineScene | null = null, gone = false, visible = true;
    const progress = () => { const r = el.getBoundingClientRect(); return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))); };
    const onScroll = () => {
      if (calm.matches) return;
      const p = progress();
      scene?.setProgress(p);
      const show = [p < 0.04 ? 1 : fade(p, -1, 0.115), ...REGIONS.map((r) => fade(p, r.from, r.to)), fade(p, 0.83, 9)];
      panels.forEach((d, i) => { d.style.opacity = String(show[i]); d.style.transform = `translateY(${(1 - show[i]) * 14}px)`; d.style.visibility = show[i] > 0.01 ? "visible" : "hidden"; });
      if (scene && panels[0]) { // no celular, a coluna ocupa o espaço livre entre o topo e o texto do momento
        const now = panels[show.indexOf(Math.max(...show))];
        scene.setRoom(now.offsetTop);
      }
    };
    const onPointer = (e: PointerEvent) => { if (e.pointerType === "mouse") scene?.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };
    const onSize = () => { scene?.resize(); onScroll(); };
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; scene?.run(visible && !document.hidden); });
    const onHide = () => scene?.run(visible && !document.hidden);
    onScroll();
    import("./spine-scene").then((m) => m.createSpine(cv, calm.matches)).then((s) => {
      if (gone) { s.dispose(); return; }
      scene = s; s.setProgress(calm.matches ? 1 : progress()); s.setRoom(panels[0].offsetTop); onScroll(); s.run(visible); setState("ready");
    }).catch(() => { if (!gone) setState("failed"); }); // sem 3D no aparelho: fica a imagem
    seen.observe(el);
    addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onSize); addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onHide);
    return () => {
      gone = true; seen.disconnect(); scene?.dispose();
      removeEventListener("scroll", onScroll); removeEventListener("resize", onSize); removeEventListener("pointermove", onPointer); document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  const panel = "site-panel absolute inset-x-0 bottom-0 px-6 pb-[max(2.25rem,env(safe-area-inset-bottom))] lg:inset-y-0 lg:flex lg:items-center lg:px-8 lg:pb-0";
  return (
    <section ref={section} className="site-spine relative bg-[#0e2341] text-white" aria-label="Abertura">
      <div className="site-stage sticky top-0 h-svh overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_72%_42%,#2c5a95_0%,#17365f_46%,#0e2341_100%)]" aria-hidden />
        {state === "failed" && <div className="absolute inset-0 bg-[url(/brand/fotos/fisioterapia.jpg)] bg-cover bg-[50%_20%] opacity-60 [mask-image:linear-gradient(#000_30%,transparent_70%)] lg:left-1/2 lg:[mask-image:linear-gradient(to_left,#000_50%,transparent)]" aria-hidden />}
        <canvas ref={canvas} className={`absolute inset-0 size-full transition-opacity duration-1000 ${state === "ready" ? "opacity-100" : "opacity-0"}`} aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[62%] bg-[linear-gradient(to_top,#0e2341_38%,transparent)] lg:hidden" aria-hidden />
        <div className="relative mx-auto h-full max-w-6xl">
          <div className={panel}><div className="lg:w-[33rem]">{children}</div></div>
          {REGIONS.map((r, i) => (
            <div key={r.name} className={`${panel} opacity-0`}>
              <div className="lg:w-[26rem]">
                <p className="font-serif leading-[.8]"><span className="block text-[8.5rem] text-[#e9c983] lg:text-[13rem]">{r.n}</span><span className="mt-4 block text-5xl lg:mt-6 lg:text-6xl">{r.name}</span></p>
                <p className="mt-4 max-w-sm text-lg text-white/80">{r.text}</p>
              </div>
            </div>
          ))}
          <div className={`${panel} opacity-0`}><div className="lg:w-[33rem]">{ending}</div></div>
        </div>
      </div>
    </section>
  );
}
