import { Logo } from "@/components/logo";
import { RefreshButton } from "@/components/refresh-button";
// Barra fixa no topo: ocupa a área da barra de status do celular (safe area) e leva o logo e o botão Atualizar.
export function TopBar() {
  return (
    <header className="sz-top-bar sticky top-0 z-40 bg-gradient-to-b from-[#16335a] to-[#25508a] text-white shadow-[0_10px_30px_-12px_rgba(20,36,59,.55)] md:hidden">
      <div className="sz-safe-top" />
      <div className="flex h-16 items-center justify-between px-5">
        <Logo small />
        <RefreshButton />
      </div>
      <div className="gold-rule opacity-80" aria-hidden />
    </header>
  );
}
