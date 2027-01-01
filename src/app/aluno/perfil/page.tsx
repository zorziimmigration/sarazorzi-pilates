import { requireRole } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";
import { ContactForm } from "./contact-form";
import { PhotoEditor } from "@/components/photo-editor";
import { PushToggle } from "@/components/push-toggle";
import { LinkRow } from "@/components/ui";
import { ClipboardList, FileHeart, FileSignature, History, LogOut, ShieldCheck, Wallet } from "lucide-react";
import { InstallHint } from "@/components/install-hint";

export default async function Perfil() {
  const { sb, user } = await requireRole("student", { skipIntake: true, skipTerm: true });
  const { data: me } = await sb.from("student_profile").select("*").eq("user_id", user.id).single();
  return (
    <div className="space-y-6">
      <header className="flex flex-col items-center pt-2 text-center">
        {me && <PhotoEditor id={me.id} name={me.full_name || me.email} path={me.photo_path ?? null} size="xl" own />}
        {me && !me.photo_path && <p className="mt-3 text-sm text-muted">Toque para colocar sua foto</p>}
        <h1 className="mt-4 font-serif text-4xl leading-tight">{me?.full_name || "Meu perfil"}</h1>
        <p className="text-sm text-muted">{me?.email}</p>
      </header>
      <ul className="card divide-y divide-line p-0">
        <LinkRow href="/aluno/aulas" icon={<History />} title="Minhas aulas" sub="Histórico e reposições" />
        <LinkRow href="/aluno/anamnese" icon={<ClipboardList />} title="Minha anamnese" sub="Saúde, dores e mapa corporal" />
        <LinkRow href="/aluno/evolucao" icon={<FileHeart />} title="Relatórios e fotos" sub="O que a Sara compartilhou com você" />
        <LinkRow href="/aluno/pagamentos" icon={<Wallet />} title="Pagamentos" sub="Mensalidades e vencimentos" />
        <LinkRow href="/aluno/termo" icon={<FileSignature />} title="Contrato e regras" sub="Leia, assine e baixe sua cópia" />
      </ul>
      <PushToggle />
      <ProfileForm name={me?.full_name ?? ""} phone={me?.phone ?? ""} email={me?.email ?? ""} />
      <ContactForm birth={me?.birth_date ?? ""} address={me?.address ?? ""} eName={me?.emergency_name ?? ""} ePhone={me?.emergency_phone ?? ""} />
      <InstallHint />
      <form action="/sair" method="post"><button className="btn w-full text-danger"><LogOut size={18} aria-hidden /> Sair da conta</button></form>
      <p className="flex gap-2.5 text-xs text-muted"><ShieldCheck size={17} className="shrink-0 text-accent" aria-hidden /> Seus dados são usados apenas para organizar suas aulas no estúdio. Para corrigir ou excluir seus dados, fale com a Sara.</p>
    </div>
  );
}
