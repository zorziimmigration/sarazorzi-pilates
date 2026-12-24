"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendCode, verifyCode } from "./actions";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";

export default function Entrar() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      if (step === "email") {
        const r = await sendCode(email);
        if (r.error) setError(r.error); else setStep("code");
      } else {
        const r = await verifyCode(email, code);
        if (r.error) setError(r.error); else { router.replace("/"); router.refresh(); }
      }
    });
  };

  return (
    <main className="relative flex min-h-lvh flex-col bg-[#1b3d69] text-white md:flex-row">
      <div className="absolute inset-0 overflow-hidden md:right-1/2" aria-hidden>
        <div className="absolute inset-0 bg-cover bg-center sz-kenburns" style={{ backgroundImage: "url(/brand/studio-hero-v2.jpg)" }} />
        <div className="absolute inset-0 bg-gradient-to-b from-[#16335a]/85 via-[#234d82]/60 to-[#12294a]/90" />
      </div>
      <section className="relative flex flex-1 flex-col items-center justify-center px-6 pb-12 pt-[calc(env(safe-area-inset-top)+4rem)] text-center">
        <Logo large className="sz-rise" />
        <div className="sz-line mt-7 h-px w-28 bg-gradient-to-r from-transparent via-[#e2c27a] to-transparent" aria-hidden />
        <p className="sz-rise mt-6 font-serif text-2xl italic text-[#f6ead0]" style={{ animationDelay: ".3s" }}>Seu momento de cuidar de você.</p>
      </section>
      <section className="relative rounded-t-[2.25rem] bg-bg px-7 pb-[max(2rem,env(safe-area-inset-bottom))] pt-9 text-ink shadow-[0_-24px_60px_rgba(10,24,45,.45)] md:flex md:w-1/2 md:items-center md:rounded-none md:shadow-none">
        <div className="absolute left-1/2 top-0 h-[3px] w-14 -translate-x-1/2 rounded-b-full bg-gradient-to-r from-[#c9a352] via-[#f3e0ad] to-[#c9a352] md:hidden" aria-hidden />
        <div className="mx-auto w-full max-w-md">
      <p className="eyebrow mb-2">{step === "email" ? "Área exclusiva" : "Quase lá"}</p>
      <h1 className="mb-2 font-serif text-[2.6rem] leading-none">{step === "email" ? "Bem-vinda(o)" : "Confira seu e-mail"}</h1>
      <p className="mb-7 text-muted">
        {step === "email"
          ? "Digite o e-mail cadastrado no estúdio para ver e agendar suas aulas."
          : <>Enviamos um e-mail para <b className="font-medium text-ink">{email}</b>. Abra neste mesmo aparelho e toque no link para entrar. Se o e-mail trouxer um código, digite abaixo.</>}
      </p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {step === "email" ? (
          <div>
            <label htmlFor="email" className="label">E-mail</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" placeholder="voce@email.com" required className="input h-14"
              value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby="err" />
          </div>
        ) : (
          <div>
            <label htmlFor="code" className="label">Código de acesso</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required
              className="input h-14 tracking-[.5em] text-center text-xl" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={!!error} aria-describedby="err" />
          </div>
        )}
        {error && <p id="err" role="alert" className="text-danger text-sm">{error}</p>}
        <button className="btn-primary h-14 w-full text-base" disabled={pending}>
          {pending ? "Aguarde…" : step === "email" ? "Entrar com meu e-mail" : "Entrar"}
        </button>
        {step === "code" && (
          <button type="button" className="btn w-full text-muted" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
            Usar outro e-mail
          </button>
        )}
      </form>
      <p className="mt-8 flex items-center justify-center gap-2 text-xs text-muted"><ShieldCheck size={16} className="text-accent" aria-hidden /> Acesso seguro pelo seu e-mail, sem senha</p>
        </div>
      </section>
    </main>
  );
}
