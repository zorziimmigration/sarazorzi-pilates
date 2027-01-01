import { supabaseServer } from "@/lib/supabase/server";

// Entrega a foto de postura com a sessão de quem pede. As regras do banco decidem quem vê,
// e sem autorização em vigor ninguém vê. Nada fica guardado no aparelho.
export async function GET(_: Request, { params }: { params: Promise<{ client: string; file: string }> }) {
  const { client, file } = await params;
  const none = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/.test(client) || !/^[0-9a-f-]{36}\.jpg$/.test(file)) return none();
  const sb = await supabaseServer();
  const { data: ok } = await sb.rpc("posture_ok", { p_client: client });
  if (ok !== true) return none();
  const { data } = await sb.storage.from("postura").download(`${client}/${file}`);
  if (!data) return none();
  return new Response(data, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
}
