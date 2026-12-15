"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarCheck, Megaphone, X } from "lucide-react";
import { studentBanners, type StudentBanner } from "@/app/aluno/banner-actions";

const KEY = "sz-banners-fechados";
const closed = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };

// Bannerzinho no topo das telas do aluno: aula de hoje/amanhã e comunicados da Sara.
export function StudentBannerBar() {
  const pathname = usePathname();
  const [items, setItems] = useState<StudentBanner[]>([]);
  useEffect(() => {
    if (pathname.startsWith("/aluno/anamnese")) return;
    studentBanners().then((r) => { const c = closed(); setItems(r.filter((b) => !c.includes(b.id))); }).catch(() => {});
  }, [pathname]);
  if (items.length === 0 || pathname.startsWith("/aluno/anamnese")) return null;
  const close = (id: string) => {
    setItems((x) => x.filter((b) => b.id !== id));
    try { localStorage.setItem(KEY, JSON.stringify([...closed(), id].slice(-50))); } catch {}
  };
  return (
    <div className="mb-6 space-y-2">
      {items.map((b) => {
        const Icon = b.tone === "class" ? CalendarCheck : Megaphone;
        const inner = (
          <>
            <p className="font-semibold leading-tight">{b.title}</p>
            {b.body && <p className="text-sm opacity-85 whitespace-pre-line">{b.body}</p>}
          </>
        );
        return (
          <div key={b.id} role="status" className={`flex items-start gap-3 rounded-2xl p-3 shadow-sm ${b.tone === "class" ? "bg-gradient-to-r from-[#5a95d3] to-[#4686c9] text-white" : "border border-accent/40 bg-[#fff8e8]"}`}>
            <Icon size={20} className={`mt-0.5 shrink-0 ${b.tone === "class" ? "" : "text-accent"}`} aria-hidden />
            {b.href ? <Link href={b.href} className="flex-1">{inner}</Link> : <div className="flex-1">{inner}</div>}
            <button type="button" onClick={() => close(b.id)} className="rounded-full p-1 opacity-70" aria-label="Fechar aviso"><X size={18} /></button>
          </div>
        );
      })}
    </div>
  );
}
