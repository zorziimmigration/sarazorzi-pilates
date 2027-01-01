"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { appScroller } from "@/lib/page-scroll";

const tops = new Map<string, number>(); // onde a pessoa parou em cada tela
const url = () => location.pathname + location.search;
let back: number | null = null; // rolagem a devolver depois de um voltar

/** Cuida da rolagem no celular: volta aonde a pessoa estava e mantém as barras paradas quando o teclado abre e fecha. */
export function AppScroll() {
  const path = usePathname();
  useEffect(() => {
    const el = appScroller();
    if (!el) return;
    if (back === null && !location.hash) el.scrollTop = 0;
  }, [path]);
  useEffect(() => {
    const el = appScroller();
    if (!el) return;
    let frame = 0, settle: ReturnType<typeof setTimeout>;
    const stop = () => { cancelAnimationFrame(frame); back = null; };
    const onScroll = () => { if (back === null) tops.set(url(), el.scrollTop); };
    const onPop = () => {
      stop();
      const top = back = tops.get(url()) ?? 0, until = Date.now() + 1500;
      // o conteúdo pode chegar aos poucos: insiste até caber a rolagem guardada
      const put = () => { el.scrollTop = top; if (Date.now() < until) frame = requestAnimationFrame(put); else stop(); };
      frame = requestAnimationFrame(put);
    };
    // Defeito do iOS: ao fechar o teclado a tela inteira pode ficar presa mais acima.
    const typing = () => !!document.activeElement?.matches("input, textarea, select, [contenteditable]");
    const vv = window.visualViewport, shell = el.parentElement!, nav = shell.querySelector<HTMLElement>(".sz-bottom-nav");
    // O teclado cobre a barra de baixo em vez de empurrá-la: só o meio encolhe. Se o iOS deslocar a tela, a moldura desce junto.
    const hold = () => {
      if (!vv) return;
      // no iPhone com o app instalado, a tela inteira é a única medida que o iOS nunca encolhe
      const full = (navigator as { standalone?: boolean }).standalone && innerWidth === screen.width;
      document.documentElement.style.setProperty("--app-h", full ? `${screen.height}px` : "");
      const covered = shell.offsetHeight - vv.height, open = typing() && covered > 120;
      const kb = open ? Math.max(0, Math.round(covered - (nav?.offsetHeight ?? 0))) : 0;
      const pan = Math.max(0, Math.round(vv.pageTop)), was = el.style.getPropertyValue("--kb");
      el.style.setProperty("--kb", `${kb}px`);
      shell.style.setProperty("--pan", `${pan}px`);
      shell.toggleAttribute("data-pan", pan > 0);
      const field = document.activeElement;
      if (!open || was === `${kb}px` || !field || !el.contains(field)) return;
      const f = field.getBoundingClientRect(), box = el.getBoundingClientRect();
      if (f.top < box.top + 16 || f.bottom > box.bottom - 96) el.scrollTop += f.top - box.top - Math.max(24, (box.height - f.height) / 3);
    };
    const unstick = () => { hold(); clearTimeout(settle); settle = setTimeout(() => { if (!typing()) window.scrollTo(0, 0); hold(); }, 120); };
    hold();
    const noZoom = (e: Event) => e.preventDefault();
    el.addEventListener("scroll", onScroll, { passive: true });
    for (const t of ["touchstart", "wheel"]) el.addEventListener(t, stop, { passive: true });
    addEventListener("popstate", onPop); addEventListener("focusout", unstick); addEventListener("pageshow", unstick);
    document.addEventListener("visibilitychange", unstick); document.addEventListener("gesturestart", noZoom);
    vv?.addEventListener("resize", unstick); vv?.addEventListener("scroll", hold); addEventListener("scroll", hold);
    return () => {
      stop(); clearTimeout(settle);
      el.removeEventListener("scroll", onScroll);
      for (const t of ["touchstart", "wheel"]) el.removeEventListener(t, stop);
      removeEventListener("popstate", onPop); removeEventListener("focusout", unstick); removeEventListener("pageshow", unstick);
      document.removeEventListener("visibilitychange", unstick); document.removeEventListener("gesturestart", noZoom);
      vv?.removeEventListener("resize", unstick); vv?.removeEventListener("scroll", hold); removeEventListener("scroll", hold);
    };
  }, []);
  return null;
}
