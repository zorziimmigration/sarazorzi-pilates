import Image from "next/image";
import { brand } from "@/lib/brand";
// Logotipo oficial em dourado (fundo removido de /public/brand/logo.jpg, sem redesenho).
export function Logo({ className = "", small = false, large = false }: { className?: string; small?: boolean; large?: boolean }) {
  const h = large ? "h-20 sm:h-24" : small ? "h-8" : "h-14";
  return (
    <div className={`inline-block ${className}`}>
      <Image src="/brand/logo-gold.png" alt={brand.name} width={1206} height={264} priority
        className={`${h} w-auto drop-shadow-[0_1px_1px_rgba(0,0,0,.25)]`} />
    </div>
  );
}
