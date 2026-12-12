"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendCode, verifyCode } from "./actions";
import { brand } from "@/lib/brand";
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
    <main className="relative min-h-dvh flex flex-col text-white bg-[#3f74b3]">
      <div className="absolute inset-0 bg-cover bg-center sz-kenburns" style={{ backgroundImage: "url(/brand/studio-hero.jpg)" }} aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-[#3f74b3]/55 via-[#2f62a0]/45 to-[#1f4373]/80" aria-hidden />
      <section className="flex-1 flex flex-col items-center justify-center px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-10 text-center relative">
        <Logo large />
        <div className="mt-6 h-px w-24 bg-gradient-to-r from-transparent via-[#c9a352] to-transparent" aria-hidden />
        <p className="mt-5 font-serif text-xl text-[#e9dcc0] italic">Seu momento de cuidar de você.</p>
        
      </section>
      <section className="relative bg-bg text-ink rounded-t-[2rem] px-6 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-[0_-10px_40px_rgba(0,0,0,.25)]">
        <div className="max-w-md mx-auto">
      <h1 className="font-serif text-4xl mb-2">{step === "email" ? "Bem-vinda(o)!" : "Confira seu e-mail"}</h1>
      <p className="text-muted mb-6">
        {step === "email"
          ? "Digite o e-mail cadastrado no estúdio para ver e agendar suas aulas."
          : `Enviamos um e-mail para ${email}. Abra neste mesmo aparelho e toque no link para entrar. Se o e-mail trouxer um código, digite abaixo.`}
      </p>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {step === "email" ? (
          <div>
            <label htmlFor="email" className="label">E-mail</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" required className="input"
              value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby="err" />
          </div>
        ) : (
          <div>
            <label htmlFor="code" className="label">Código de acesso</label>
            <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required
              className="input tracking-[.5em] text-center text-xl" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={!!error} aria-describedby="err" />
          </div>
        )}
        {error && <p id="err" role="alert" className="text-danger text-sm">{error}</p>}
        <button className="btn-primary w-full" disabled={pending}>
          {pending ? "Aguarde…" : step === "email" ? "Entrar com meu e-mail" : "Entrar"}
        </button>
        {step === "code" && (
          <button type="button" className="btn w-full text-muted" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
            Usar outro e-mail
          </button>
        )}
      </form>
      <p className="text-xs text-muted mt-8 text-center">{brand.name} · sem senha, acesso seguro pelo seu e-mail</p>
        </div>
      </section>
    </main>
  );
}
