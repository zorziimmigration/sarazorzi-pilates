"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, RefreshCw } from "lucide-react";
import { newVersion, reloadTo } from "@/lib/version";

/** Busca os dados novos sem sair da tela nem perder o que está sendo escrito. `bar` é o do topo do celular. */
export function RefreshButton({ bar = false }: { bar?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const clicked = useRef(false);
  useEffect(() => {
    if (pending || !clicked.current) return;
    clicked.current = false;
    setDone(true);
    const t = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(t);
  }, [pending]);
  const refresh = () => start(async () => {
    const v = await newVersion();
    if (v) return reloadTo(v);
    clicked.current = true;
    start(() => router.refresh());
  });
  const text = pending ? (bar ? "Atualizar" : "Atualizando…") : done ? (bar ? "Pronto" : "Atualizado") : "Atualizar";
  return (
    <button type="button" onClick={refresh} disabled={pending} aria-label="Atualizar a página"
      className={bar ? "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#e2c27a]/50 bg-white/10 px-3 text-sm font-medium text-[#f6ead0] transition active:scale-95"
        : "btn-soft mb-3 ml-auto hidden h-11 px-4 text-sm md:inline-flex print:hidden"}>
      {done && !pending ? <Check className="size-4" aria-hidden /> : <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} aria-hidden />}
      <span aria-live="polite" className={bar ? "max-[374px]:sr-only" : ""}>{text}</span>
    </button>
  );
}
