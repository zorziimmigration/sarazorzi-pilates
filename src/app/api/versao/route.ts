export const dynamic = "force-dynamic";
/** Versão publicada agora. O app aberto compara com a sua e se atualiza sozinho. */
export function GET() {
  return Response.json({ v: process.env.SZ_BUILD ?? "" }, { headers: { "cache-control": "no-store" } });
}
