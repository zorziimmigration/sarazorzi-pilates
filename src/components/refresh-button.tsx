"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";

export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={pending}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#e2c27a]/50 bg-white/10 px-3.5 text-sm font-medium text-[#f6ead0] transition active:scale-95"
      aria-label="Atualizar dados">
      <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} aria-hidden /> <span className="max-[430px]:sr-only">{pending ? "Atualizando…" : "Atualizar"}</span>
    </button>
  );
}
