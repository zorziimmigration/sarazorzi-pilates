import { Logo } from "@/components/logo";
import { BackButton } from "@/components/back";
import { RefreshButton } from "@/components/refresh-button";
// Barra fixa no topo: ocupa a área da barra de status do celular (safe area) e leva o logo e o botão Atualizar.
export function TopBar() {
  return (
    <header className="sz-top-bar sticky top-0 z-40 bg-[#16335a] bg-gradient-to-b from-[#16335a] to-[#25508a] text-white shadow-[0_10px_30px_-12px_rgba(20,36,59,.55)] md:hidden">
      {/* faixa lisa colada no alto: é dela que o iPhone tira a cor da área do relógio */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-5 bg-[#16335a]" aria-hidden />
      <div className="sz-safe-top" />
      <div className="flex h-16 items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-1.5"><BackButton bar /><Logo small /></div>
        <RefreshButton bar />
      </div>
      <div className="gold-rule opacity-80" aria-hidden />
    </header>
  );
}
