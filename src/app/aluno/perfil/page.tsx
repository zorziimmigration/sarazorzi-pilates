import { requireRole } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";
import { Avatar } from "@/components/ui";
import { LogOut, ShieldCheck } from "lucide-react";
import { InstallHint } from "@/components/install-hint";

export default async function Perfil() {
  const { sb, user } = await requireRole("student", { skipIntake: true, skipTerm: true });
  const { data: me } = await sb.from("student_profile").select("full_name, phone, email").eq("user_id", user.id).single();
  return (
    <div className="space-y-6">
      <header className="flex flex-col items-center pt-2 text-center">
        <Avatar name={me?.full_name || me?.email} size="lg" />
        <h1 className="mt-4 font-serif text-4xl leading-tight">{me?.full_name || "Meu perfil"}</h1>
        <p className="text-sm text-muted">{me?.email}</p>
      </header>
      <ProfileForm name={me?.full_name ?? ""} phone={me?.phone ?? ""} email={me?.email ?? ""} />
      <InstallHint />
      <form action="/sair" method="post"><button className="btn w-full text-danger"><LogOut size={18} aria-hidden /> Sair da conta</button></form>
      <p className="flex gap-2.5 text-xs text-muted"><ShieldCheck size={17} className="shrink-0 text-accent" aria-hidden /> Seus dados são usados apenas para organizar suas aulas no estúdio. Para corrigir ou excluir seus dados, fale com a Sara.</p>
    </div>
  );
}
