import { SIGN_H, SIGN_W } from "@/lib/contract";

export function SignatureView({ path, name, guardian }: { path: string; name: string; guardian: boolean }) {
  return (
    <div className="space-y-4">
      <svg viewBox={`0 0 ${SIGN_W} ${SIGN_H}`} className="h-28 w-full" role="img" aria-label={`Assinatura de ${name}`}><path d={path} fill="none" stroke="var(--brand-deep)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></svg>
      <div className="gold-rule" aria-hidden />
      <p className="text-center font-medium">{name}{guardian && ", responsável legal"}</p>
    </div>
  );
}
