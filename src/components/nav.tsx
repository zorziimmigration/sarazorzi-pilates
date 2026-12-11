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
    <nav aria-label="Navegação principal"
      className="fixed bottom-0 inset-x-0 bg-card/95 backdrop-blur border-t border-line pb-[env(safe-area-inset-bottom)] z-20 md:top-0 md:right-auto md:w-56 md:border-t-0 md:border-r md:pt-8">
      <ul className="flex md:flex-col max-w-xl mx-auto md:px-3 md:gap-1">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === `/${kind}` ? path === href : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex flex-col md:flex-row items-center md:gap-3 gap-1 py-2 md:px-3 md:py-3 rounded-xl text-[11px] md:text-sm ${active ? "text-brand font-semibold md:bg-brand-soft" : "text-muted"}`}>
                <Icon size={22} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
