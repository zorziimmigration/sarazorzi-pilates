import { requireRole } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";
import { InstallHint } from "@/components/install-hint";

export default async function Perfil() {
  const { sb, user } = await requireRole("student", { skipIntake: true });
  const { data: me } = await sb.from("student_profile").select("full_name, phone, email").eq("user_id", user.id).single();
  return (
    <div className="space-y-5">
      <h1 className="font-serif text-3xl">Meu perfil</h1>
      <ProfileForm name={me?.full_name ?? ""} phone={me?.phone ?? ""} email={me?.email ?? ""} />
      <InstallHint />
      <form action="/sair" method="post"><button className="btn w-full text-danger">Sair da conta</button></form>
      <p className="text-xs text-muted">Seus dados são usados apenas para organizar suas aulas no estúdio. Para corrigir ou excluir seus dados, fale com a Sarah.</p>
    </div>
  );
}
