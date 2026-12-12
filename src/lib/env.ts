// Lê a configuração do Supabase de forma resiliente.
// No Cloudflare Workers, variáveis NEXT_PUBLIC_* só são embutidas se existirem no momento do build;
// por isso também lemos em tempo de execução (process.env[nome] dinâmico) e repassamos ao navegador.
const read = (name: string) => {
  try { return (process.env as Record<string, string | undefined>)[name] || ""; } catch { return ""; }
};
export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || read("NEXT_PUBLIC_SUPABASE_URL") || read("SUPABASE_URL");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || read("NEXT_PUBLIC_SUPABASE_ANON_KEY") || read("SUPABASE_ANON_KEY");
  return { url, key, ok: Boolean(url && key) };
}
