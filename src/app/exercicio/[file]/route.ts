import { supabaseServer } from "@/lib/supabase/server";

// Capa e vídeo dos exercícios, com a sessão de quem pede: as regras do banco decidem quem pode ver.
// O vídeo segue por um endereço temporário do armazenamento, que atende os pedidos por trechos que o iPhone exige.
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!/^[0-9a-f-]{36}\.(jpg|mp4|mov|webm)$/.test(file)) return missing();
  const box = (await supabaseServer()).storage.from("exercicios");
  if (file.endsWith(".jpg")) {
    const { data } = await box.download(file);
    if (!data) return missing();
    return new Response(data, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=604800", Vary: "Cookie" } });
  }
  const { data } = await box.createSignedUrl(file, 7200);
  if (!data) return missing();
  return new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, max-age=3600", Vary: "Cookie" } });
}
