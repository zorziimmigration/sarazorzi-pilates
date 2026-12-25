import Image from "next/image";
import { brand } from "@/lib/brand";
// Logotipo oficial em dourado (fundo preto removido de /public/brand/logo.jpg, sem redesenho).
export function Logo({ className = "", small = false, large = false }: { className?: string; small?: boolean; large?: boolean }) {
  const h = large ? "h-[4.25rem] sm:h-24" : small ? "h-9" : "h-14";
  return (
    <div className={`inline-block ${className}`}>
      <Image src="/brand/logo-ouro.png" alt={brand.name} width={900} height={201} priority
        className={`${h} w-auto drop-shadow-[0_1px_2px_rgba(0,0,0,.35)]`} />
    </div>
  );
}
