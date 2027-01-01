// Gera o contrato em PDF no próprio aparelho, com a versão, a assinatura e o código de conferência.
export async function downloadTermPdf(t: { title: string; body: string; version: number; published: string; sign?: { name: string; cpf: string; guardian: boolean; at: string; path: string; hash: string } }) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(t.title); doc.setAuthor("Studio Sara Zorzi"); doc.setLanguage("pt-BR");
  const [sans, bold, serif] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold), doc.embedFont(StandardFonts.TimesRomanBold)]);
  const blue = rgb(0.106, 0.239, 0.412), ink = rgb(0.08, 0.14, 0.23), gold = rgb(0.79, 0.64, 0.32), gray = rgb(0.35, 0.42, 0.51);
  const W = 595.28, H = 841.89, M = 56;
  // As fontes padrão do PDF só têm caracteres latinos: emojis e afins são retirados.
  const allowed = new Set(sans.getCharacterSet());
  const clean = (s: string) => Array.from(s.replace(/\t/g, "  ").replace(/\u00a0/g, " ")).filter((ch) => allowed.has(ch.codePointAt(0)!)).join("");
  let page = doc.addPage([W, H]), y = H - M;
  const write = (text: string, font: typeof sans, size: number, color = ink, gap = 1.45) => {
    let line = "";
    const flush = () => { if (y - size < M) { page = doc.addPage([W, H]); y = H - M; } y -= size; page.drawText(line, { x: M, y, size, font, color }); y -= size * (gap - 1); line = ""; };
    for (const word of clean(text).split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > W - 2 * M) { flush(); line = word; } else line = next;
    }
    flush();
  };
  write("STUDIO SARA ZORZI", bold, 9, gold); y -= 4;
  write(t.title, serif, 22, blue, 1.25); y -= 4;
  write(`Versão ${t.version}, publicada em ${t.published}`, sans, 9, gray); y -= 6;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: gold }); y -= 14;
  for (const raw of t.body.split("\n")) {
    const l = raw.trim();
    if (!l) { y -= 6; continue; }
    if (l.startsWith("#")) { y -= 6; write(l.replace(/^#+\s*/, ""), bold, 12, blue); y -= 2; } else if (l.startsWith("!")) write(l.replace(/^!\s*/, ""), bold, 11.5); else write(l, sans, 10.5);
  }
  if (t.sign) {
    if (y < M + 190) { page = doc.addPage([W, H]); y = H - M; }
    y -= 14;
    write("Li e concordo com as regras do Studio Sara Zorzi.", bold, 10.5, blue);
    page.drawSvgPath(t.sign.path, { x: M, y, scale: 0.62, borderColor: ink, borderWidth: 2.2 });
    y -= 92;
    page.drawLine({ start: { x: M, y }, end: { x: M + 230, y }, thickness: 0.8, color: gray }); y -= 4;
    write(`${t.sign.name}${t.sign.guardian ? ", responsável legal" : ""}, CPF ${t.sign.cpf}`, bold, 10, ink);
    write(`Assinado pelo aplicativo em ${t.sign.at} (horário de Brasília).`, sans, 9.5, gray);
    write(`Código de conferência: ${t.sign.hash}`, sans, 7.5, gray);
  }
  doc.getPages().forEach((p, i, all) => p.drawText(`Studio Sara Zorzi  |  ${i + 1} de ${all.length}`, { x: M, y: 28, size: 8, font: sans, color: gray }));
  const url = URL.createObjectURL(new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = `contrato-studio-sara-zorzi-v${t.version}.pdf`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
