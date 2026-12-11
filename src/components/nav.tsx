"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, Sparkles, User, Users, Wallet, Settings } from "lucide-react";

const sets = {
  aluno: [
    { href: "/aluno", label: "Início", icon: Home },
    { href: "/aluno/agendar", label: "Agenda", icon: CalendarDays },
    { href: "/aluno/jornada", label: "Minha jornada", icon: Sparkles },
    { href: "/aluno/perfil", label: "Perfil", icon: User },
  ],
  master: [
    { href: "/master", label: "Início", icon: Home },
    { href: "/master/agenda", label: "Agenda", icon: CalendarDays },
    { href: "/master/alunos", label: "Alunos", icon: Users },
    { href: "/master/financeiro", label: "Financeiro", icon: Wallet },
    { href: "/master/ajustes", label: "Ajustes", icon: Settings },
  ],
};

export function BottomNav({ kind }: { kind: keyof typeof sets }) {
  const path = usePathname();
  const items = sets[kind];
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:inset-y-0 md:right-auto md:w-60 md:border-r md:border-t-0 md:pt-8">
      <div className="hidden px-7 pb-8 md:block">
        <p className="font-serif text-xl tracking-tight text-ink">Sara Zorzi</p>
        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.2em] text-muted">Pilates · {kind === "master" ? "Gestão" : "Sua jornada"}</p>
      </div>
      <ul className="mx-auto flex max-w-xl md:flex-col md:gap-1 md:px-3">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === `/${kind}` ? path === href : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-1 px-1 py-2 text-[10px] transition-colors md:flex-row md:gap-3 md:rounded-xl md:px-4 md:py-3 md:text-sm ${active ? "font-semibold text-brand md:bg-brand-soft" : "text-muted hover:text-ink"}`}>
                {active && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-brand md:hidden" />}
                <Icon size={21} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                <span className="truncate">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
