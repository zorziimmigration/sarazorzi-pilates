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
    <main className="min-h-dvh flex flex-col justify-center px-6 max-w-md mx-auto">
      <Logo className="mb-10" />
      <h1 className="font-serif text-4xl mb-2">{step === "email" ? "Bem-vinda(o)!" : "Confira seu e-mail"}</h1>
      <p className="text-muted mb-8">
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
          {pending ? "Aguarde…" : step === "email" ? "Receber código" : "Entrar"}
        </button>
        {step === "code" && (
          <button type="button" className="btn w-full text-muted" onClick={() => { setStep("email"); setCode(""); setError(null); }}>
            Usar outro e-mail
          </button>
        )}
      </form>
      <p className="text-xs text-muted mt-10 text-center">{brand.name} · sem senha, acesso seguro por código</p>
    </main>
  );
}
