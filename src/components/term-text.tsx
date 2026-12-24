/** Texto do contrato: linhas com # viram títulos. */
export function TermText({ body }: { body: string }) {
  return (
    <div className="space-y-2.5 leading-relaxed">
      {body.split("\n").map((raw, i) => {
        const l = raw.trim();
        if (!l) return null;
        return l.startsWith("#") ? <h2 key={i} className="pt-3 font-serif text-2xl leading-tight text-brand-deep first:pt-0">{l.replace(/^#+\s*/, "")}</h2>
          : <p key={i} className={/\[(PREENCHER|CONFIRMAR)/i.test(l) ? "rounded-xl bg-gold-soft px-3 py-2 text-accent" : undefined}>{l}</p>;
      })}
    </div>
  );
}
