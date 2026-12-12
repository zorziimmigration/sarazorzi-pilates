import { Logo } from "@/components/logo";
import { RefreshButton } from "@/components/refresh-button";
// Barra fixa no topo: ocupa a área da barra de status do celular (safe area) e leva o logo e o botão Atualizar.
export function TopBar() {
  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-[#5a95d3] to-[#4686c9] text-white shadow-md md:hidden">
      <div style={{ height: "env(safe-area-inset-top)" }} />
      <div className="flex h-14 items-center justify-between px-4">
        <Logo small />
        <RefreshButton />
      </div>
    </header>
  );
}
