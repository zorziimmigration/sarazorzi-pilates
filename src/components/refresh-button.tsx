"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";

export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={pending}
      className="fixed top-[calc(env(safe-area-inset-top)+0.75rem)] right-3 z-40 inline-flex items-center gap-1.5 rounded-full bg-card/90 backdrop-blur border border-line px-3 py-1.5 text-xs font-medium text-brand shadow-sm"
      aria-label="Atualizar dados">
      <RefreshCw className={`h-3.5 w-3.5 ${pending ? "animate-spin" : ""}`} /> {pending ? "Atualizando…" : "Atualizar"}
    </button>
  );
}
