import Image from "next/image";
import { brand } from "@/lib/brand";
// Logotipo oficial (arquivo em /public/brand/logo.jpg, fundo preto). Não redesenhar.
export function Logo({ className = "", small = false }: { className?: string; small?: boolean }) {
  return (
    <div className={`inline-block rounded-xl bg-black ${small ? "px-3 py-2" : "px-5 py-4"} ${className}`}>
      <Image src="/brand/logo.jpg" alt={brand.name} width={1280} height={426} priority className={small ? "h-9 w-auto" : "h-16 w-auto"} />
    </div>
  );
}
