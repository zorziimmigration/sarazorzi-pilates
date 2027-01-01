"use client";
import { useEffect } from "react";
import { newVersion, reloadTo } from "@/lib/version";

/** Registra o service worker e, ao voltar para o app, abre a versão nova se houver uma publicada. */
export function SWRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const busy = () => document.visibilityState !== "visible" || !!document.activeElement?.matches("input, textarea, select");
    const check = async () => {
      if (busy()) return;
      const v = await newVersion();
      if (v && !busy()) reloadTo(v);
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
  return null;
}
