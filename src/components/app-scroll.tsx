"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { appScroller } from "@/lib/page-scroll";

const tops = new Map<string, number>(); // onde a pessoa parou em cada tela
const url = () => location.pathname + location.search;
let back: number | null = null; // rolagem a devolver depois de um voltar

/** Cuida da rolagem do app instalado no iPhone: volta aonde a pessoa estava e desfaz o deslocamento deixado pelo teclado. */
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
    const unstick = () => { clearTimeout(settle); settle = setTimeout(() => { if (!typing()) window.scrollTo(0, 0); }, 120); };
    const noZoom = (e: Event) => e.preventDefault();
    const vv = window.visualViewport;
    el.addEventListener("scroll", onScroll, { passive: true });
    for (const t of ["touchstart", "wheel"]) el.addEventListener(t, stop, { passive: true });
    addEventListener("popstate", onPop); addEventListener("focusout", unstick); addEventListener("pageshow", unstick);
    document.addEventListener("visibilitychange", unstick); document.addEventListener("gesturestart", noZoom);
    vv?.addEventListener("resize", unstick);
    return () => {
      stop(); clearTimeout(settle);
      el.removeEventListener("scroll", onScroll);
      for (const t of ["touchstart", "wheel"]) el.removeEventListener(t, stop);
      removeEventListener("popstate", onPop); removeEventListener("focusout", unstick); removeEventListener("pageshow", unstick);
      document.removeEventListener("visibilitychange", unstick); document.removeEventListener("gesturestart", noZoom);
      vv?.removeEventListener("resize", unstick);
    };
  }, []);
  return null;
}
