import { supabaseServer } from "@/lib/supabase/server";

// Entrega a foto do aluno com a sessão de quem pede: as regras do banco decidem quem pode ver.
// Cada foto nova tem outro nome, então o aparelho pode guardar a imagem por uma semana.
export async function GET(_: Request, { params }: { params: Promise<{ client: string; file: string }> }) {
  const { client, file } = await params;
  if (!/^[0-9a-f-]{36}$/.test(client) || !/^[0-9a-f-]{36}\.jpg$/.test(file)) return new Response(null, { status: 404 });
  const { data } = await (await supabaseServer()).storage.from("fotos").download(`${client}/${file}`);
  if (!data) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(data, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=604800", Vary: "Cookie" } });
}
