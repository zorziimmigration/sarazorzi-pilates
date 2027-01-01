"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, CalendarDays, Sparkles, User, Users, Wallet, Settings, LogOut, MapPin } from "lucide-react";
import { Logo } from "@/components/logo";

const sets = {
  aluno: [
    { href: "/aluno", label: "Início", icon: Home },
    { href: "/aluno/agendar", label: "Agenda", icon: CalendarDays },
    { href: "/aluno/jornada", label: "Jornada", icon: Sparkles },
    { href: "/aluno/estudio", label: "Estúdio", icon: MapPin },
    { href: "/aluno/perfil", label: "Perfil", icon: User },
  ],
  master: [
    { href: "/master", label: "Início", icon: Home },
    { href: "/master/agenda", label: "Agenda", icon: CalendarDays },
    { href: "/master/alunos", label: "Alunos", icon: Users },
    { href: "/master/financeiro", label: "Financeiro", icon: Wallet },
    { href: "/master/ajustes", label: "Gestão", icon: Settings },
  ],
};

export function BottomNav({ kind }: { kind: keyof typeof sets }) {
  const path = usePathname();
  const items = sets[kind];
  return (
    <nav aria-label="Navegação principal"
      className="sz-bottom-nav fixed bottom-0 inset-x-0 z-20 bg-gradient-to-b from-[#25508a] to-[#1b3d69] pb-[env(safe-area-inset-bottom)] text-white shadow-[0_-12px_32px_-12px_rgba(20,36,59,.5)] md:top-0 md:right-auto md:flex md:w-64 md:flex-col md:bg-gradient-to-b md:from-[#16335a] md:via-[#1b3d69] md:to-[#25508a] md:shadow-none">
      <div className="gold-rule opacity-70 md:hidden" aria-hidden />
      <div className="hidden px-7 pb-7 pt-10 md:block"><Logo className="[&_img]:h-auto [&_img]:w-full" /><div className="gold-rule mt-7" aria-hidden /></div>
      <ul className="mx-auto flex max-w-xl md:mx-0 md:max-w-none md:flex-1 md:flex-col md:gap-1.5 md:px-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === `/${kind}` ? path === href : path.startsWith(href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11.5px] transition duration-200 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-[#e2c27a] md:min-h-12 md:flex-row md:justify-start md:gap-3.5 md:rounded-2xl md:px-4 md:text-[15px] ${active ? "font-semibold text-[#f3dfae] md:bg-white/10" : "text-white/75 hover:text-white"}`}>
                <span className={`absolute left-1/2 top-0 h-[3px] w-9 -translate-x-1/2 rounded-b-full bg-gradient-to-r from-[#c9a352] via-[#f3e0ad] to-[#c9a352] transition duration-300 md:left-0 md:top-1/2 md:h-6 md:w-[3px] md:-translate-y-1/2 md:translate-x-0 md:rounded-full ${active ? "opacity-100" : "scale-x-0 opacity-0"}`} aria-hidden />
                <Icon size={22} strokeWidth={active ? 2 : 1.6} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <form action="/sair" method="post" className="hidden p-4 md:block">
        <button className="flex min-h-11 w-full items-center gap-3.5 rounded-2xl px-4 text-sm text-white/70 transition hover:bg-white/10 hover:text-white"><LogOut size={18} aria-hidden /> Sair da conta</button>
      </form>
    </nav>
  );
}
