"use client";
import { useEffect } from "react";
import { isDirty } from "@/lib/nav-memory";

const MINE = process.env.SZ_BUILD;
/** Registra o service worker e, ao voltar para o app, abre a versão nova se houver uma publicada. */
export function SWRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (!MINE) return;
    const check = async () => {
      // nunca no meio de um preenchimento
      const busy = () => document.visibilityState !== "visible" || isDirty() || /\/(avaliacao|anamnese)$/.test(location.pathname) || !!document.activeElement?.matches("input, textarea, select");
      if (busy()) return;
      const r = await fetch("/api/versao", { cache: "no-store" }).then((x) => x.json() as Promise<{ v?: string }>).catch(() => null);
      if (r?.v && r.v !== MINE && !busy() && sessionStorage.getItem("sz_versao") !== r.v) { sessionStorage.setItem("sz_versao", r.v); location.reload(); }
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  return null;
}
