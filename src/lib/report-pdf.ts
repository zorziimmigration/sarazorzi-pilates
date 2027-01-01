import type { PDFFont, PDFImage, PDFPage } from "pdf-lib";
import { monthYear, shortDate } from "@/lib/format";
import { LEVELS, viewLabel } from "@/lib/posture";
import type { Report, ReportPhoto } from "@/lib/report";

/** Monta o relatório de evolução em PDF no próprio aparelho, com a marca do estúdio. */
export async function reportPdf(r: Report): Promise<{ blob: Blob; name: string }> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create(), d = r.data;
  doc.setTitle(`Relatório de evolução, ${d.name}`); doc.setAuthor("Studio Sara Zorzi"); doc.setLanguage("pt-BR");
  const [sans, bold, serif, italic] = await Promise.all([StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic].map((f) => doc.embedFont(f)));
  const get = async (url: string) => { const x = await fetch(url).catch(() => null); return x?.ok ? new Uint8Array(await x.arrayBuffer()) : null; };
  const logoBytes = await get("/brand/logo-ouro.png"), logo = logoBytes && await doc.embedPng(logoBytes);
  const deep = rgb(0.106, 0.239, 0.412), blue = rgb(0.208, 0.404, 0.639), ink = rgb(0.08, 0.14, 0.23), gold = rgb(0.79, 0.64, 0.32), accent = rgb(0.576, 0.439, 0.165);
  const gray = rgb(0.35, 0.42, 0.51), line = rgb(0.867, 0.902, 0.941), soft = rgb(0.95, 0.965, 0.985), cream = rgb(0.984, 0.965, 0.918), white = rgb(1, 1, 1);
  const W = 595.28, H = 841.89, M = 48, CW = W - 2 * M, FOOT = 58;
  // As fontes padrão do PDF só têm caracteres latinos: emojis e afins são retirados.
  const allowed = new Set(sans.getCharacterSet());
  const clean = (s: string) => Array.from(s.replace(/[\t\u00a0]/g, " ")).filter((ch) => allowed.has(ch.codePointAt(0)!)).join("");
  let page: PDFPage, y = 0;
  const addPage = () => { page = doc.addPage([W, H]); page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: deep }); page.drawRectangle({ x: 0, y: H - 7.5, width: W, height: 1.5, color: gold }); y = H - 44; };
  const need = (h: number) => { if (y - h < FOOT) addPage(); };
  const wrap = (text: string, font: PDFFont, size: number, width: number) => text.split(/\r?\n/).map(clean).flatMap((par) => {
    const out: string[] = []; let cur = "";
    for (let word of par.split(" ")) {
      // palavra maior que a linha: quebra no meio
      while (font.widthOfTextAtSize(word, size) > width) { let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--; if (cur) { out.push(cur); cur = ""; } out.push(word.slice(0, n)); word = word.slice(n); }
      const next = cur ? `${cur} ${word}` : word;
      if (cur && font.widthOfTextAtSize(next, size) > width) { out.push(cur); cur = word; } else cur = next;
    }
    return [...out, cur];
  });
  const text = (t: string, x: number, base: number, size: number, font = sans, color = ink) => page.drawText(clean(t), { x, y: base, size, font, color });
  const center = (t: string, x: number, base: number, size: number, font = sans, color = ink) => text(t, x - font.widthOfTextAtSize(clean(t), size) / 2, base, size, font, color);
  const para = (t: string, { size = 10.5, font = sans, color = ink, x = M, width = CW, gap = 1.45 } = {}) => {
    for (const l of wrap(t, font, size, width)) { need(size * gap); y -= size * gap; text(l, x, y + size * 0.3, size, font, color); }
  };
  /** Título da seção; `keep` é o espaço mínimo que precisa caber junto com ele. */
  const section = (t: string, keep: number) => { need(46 + keep); y -= 30; text(t, M, y, 16, serif, deep); y -= 8; page.drawLine({ start: { x: M, y }, end: { x: M + 34, y }, thickness: 1.6, color: gold }); y -= 10; };
  /** Caixa de texto que continua na página seguinte quando precisa. */
  const box = (t: string, font = sans, size = 10.5) => {
    let rest = wrap(t, font, size, CW - 32); const lh = size * 1.45;
    while (rest.length) {
      need(lh + 24);
      const part = rest.slice(0, Math.max(1, Math.floor((y - FOOT - 24) / lh))), h = part.length * lh + 22; rest = rest.slice(part.length);
      page.drawRectangle({ x: M, y: y - h, width: CW, height: h, color: cream }); page.drawRectangle({ x: M, y: y - h, width: 3, height: h, color: gold });
      part.forEach((l, i) => text(l, M + 17, y - 11 - (i + 0.76) * lh, size, font)); y -= h + (rest.length ? 0 : 4);
    }
  };

  // Capa
  page = doc.addPage([W, H]);
  page.drawRectangle({ x: 0, y: H - 118, width: W, height: 118, color: deep }); page.drawRectangle({ x: 0, y: H - 120, width: W, height: 2, color: gold });
  if (logo) { const w = 224, h = (w * logo.height) / logo.width; page.drawImage(logo, { x: (W - w) / 2, y: H - 59 - h / 2, width: w, height: h }); } else center("STUDIO SARA ZORZI", W / 2, H - 64, 18, bold, gold);
  y = H - 120;
  y -= 42; text("Relatório de evolução", M, y, 27, serif, deep);
  y -= 19; text(`Período de ${shortDate(r.starts_on)} a ${shortDate(r.ends_on)}`, M, y, 11, sans, gray); y -= 18;
  const info: [string, string][] = [["Aluno", d.name], ["Nascimento", d.birth ? shortDate(d.birth) : "Não informado"], ["No estúdio desde", shortDate(d.joined)], ["Emitido em", shortDate(new Date(r.created_at).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }))]];
  const widths = [0.4, 0.2, 0.2, 0.2].map((x) => x * CW), names = wrap(d.name, bold, 10.5, widths[0] - 24), ih = 30 + names.length * 14;
  page.drawRectangle({ x: M, y: y - ih, width: CW, height: ih, color: soft });
  let ix = M; info.forEach(([k, v], i) => { text(k, ix + 13, y - 18, 8, sans, gray); (i ? [v] : names).forEach((l, n) => text(l, ix + 13, y - 33 - n * 14, 10.5, bold)); ix += widths[i]; });
  y -= ih;

  if (d.goal) { section("Objetivo", 40); box(d.goal, italic, 13); }
  if (d.message) { section("Mensagem da fisioterapeuta", 40); box(d.message); }
  if (d.diagnosis) { section("Diagnóstico fisioterapêutico", 40); para(d.diagnosis.text); para(`Registrado na avaliação de ${shortDate(d.diagnosis.on)}.`, { size: 8.5, color: gray }); }

  if (d.attendance) {
    const { total, months } = d.attendance; section("Aulas realizadas", 108);
    const top = y, h = 96, bars = months.slice(-12), max = Math.max(1, ...bars.map((m) => m.n)), x0 = M + 132, slot = (CW - 132) / bars.length, bw = Math.min(30, slot * 0.55);
    page.drawRectangle({ x: M, y: top - h, width: 112, height: h, color: soft }); center(String(total), M + 56, top - 52, 36, serif, deep); center(total === 1 ? "aula no período" : "aulas no período", M + 56, top - 72, 9, sans, gray);
    bars.forEach((m, i) => { const cx = x0 + slot * (i + 0.5), bh = (m.n / max) * 58; if (bh) page.drawRectangle({ x: cx - bw / 2, y: top - h + 16, width: bw, height: bh, color: blue }); center(String(m.n), cx, top - h + 20 + bh, 9, bold); center(`${monthYear(`${m.month}-01`).slice(0, 3)}/${m.month.slice(2, 4)}`, cx, top - h + 3, 8, sans, gray); });
    page.drawLine({ start: { x: x0, y: top - h + 16 }, end: { x: W - M, y: top - h + 16 }, thickness: 0.7, color: line }); y = top - h - 4;
    if (months.length > 12) para("O gráfico mostra os últimos 12 meses do período.", { size: 8.5, color: gray });
  }

  if (d.pain) {
    const pts = d.pain.points; section("Dor registrada nas sessões", pts.length > 1 ? 170 : 40);
    if (pts.length > 1) {
      const top = y, h = 122, x0 = M + 22, x1 = W - M - 8, px = (i: number) => x0 + (i * (x1 - x0)) / (pts.length - 1), py = (v: number) => top - 8 - ((10 - v) * (h - 26)) / 10;
      [0, 5, 10].forEach((v) => { page.drawLine({ start: { x: x0, y: py(v) }, end: { x: x1, y: py(v) }, thickness: 0.6, color: line }); text(String(v), M, py(v) - 3, 8, sans, gray); });
      const plot = (k: "before" | "after", color: typeof gold, dash?: number[]) => {
        const on = pts.map((p, i) => [i, p[k]] as const).filter((p): p is readonly [number, number] => p[1] != null);
        on.slice(1).forEach(([i, v], n) => page.drawLine({ start: { x: px(on[n][0]), y: py(on[n][1]) }, end: { x: px(i), y: py(v) }, thickness: k === "after" ? 2 : 1.4, color, dashArray: dash }));
        if (k === "after" && on.length <= 40) on.forEach(([i, v]) => page.drawCircle({ x: px(i), y: py(v), size: 2.6, color: white, borderColor: color, borderWidth: 1.5 }));
      };
      plot("before", gold, [4, 3]); plot("after", blue);
      text(shortDate(pts[0].on), x0, top - h, 8, sans, gray); const e = shortDate(pts[pts.length - 1].on); text(e, x1 - sans.widthOfTextAtSize(e, 8), top - h, 8, sans, gray);
      y = top - h - 14; page.drawLine({ start: { x: M, y: y + 3 }, end: { x: M + 16, y: y + 3 }, thickness: 2, color: blue }); text("Depois da aula", M + 21, y, 8.5, sans, gray);
      page.drawLine({ start: { x: M + 96, y: y + 3 }, end: { x: M + 112, y: y + 3 }, thickness: 1.4, color: gold, dashArray: [4, 3] }); text("Antes da aula", M + 117, y, 8.5, sans, gray); text("Escala de 0 a 10, informada pelo aluno", M + 190, y, 8.5, sans, gray); y -= 6;
    }
    const say = (p: (typeof pts)[number]) => [p.before != null && `${p.before} antes`, p.after != null && `${p.after} depois da aula`].filter(Boolean).join(" e ");
    if (pts.length) para(`Primeiro registro do período, ${shortDate(pts[0].on)}: ${say(pts[0])}.`);
    if (pts.length > 1) para(`Último registro, ${shortDate(pts[pts.length - 1].on)}: ${say(pts[pts.length - 1])}.`);
    for (const m of [d.pain.first, d.pain.last]) if (m) para(`Regiões marcadas em ${shortDate(m.on)}: ${m.text}.`);
  }

  if (d.measures) {
    const { first, last, rows } = d.measures; section("Medidas das avaliações", 80);
    const c2 = M + CW * (first ? 0.44 : 0.5), c3 = M + CW * 0.73, cw = first ? CW * 0.27 - 10 : CW * 0.5 - 10;
    const head = () => { need(40); page.drawRectangle({ x: M, y: y - 22, width: CW, height: 22, color: deep }); text("Medida", M + 10, y - 15, 9, bold, white); if (first) text(shortDate(first), c2, y - 15, 9, bold, white); text(shortDate(last), first ? c3 : c2, y - 15, 9, bold, white); y -= 22; };
    head(); let group = "";
    for (const m of rows) {
      const a = wrap(m.label, sans, 9.5, c2 - M - 20), b = first ? wrap(m.first || "Sem registro", sans, 9.5, cw) : [], c = wrap(m.last || "Sem registro", bold, 9.5, cw), h = Math.max(a.length, b.length, c.length) * 13 + 7;
      if (y - h - (m.group !== group ? 20 : 0) < FOOT) { addPage(); head(); group = ""; }
      if (m.group !== group) { group = m.group; page.drawRectangle({ x: M, y: y - 19, width: CW, height: 19, color: soft }); text(group, M + 10, y - 13, 9, bold, accent); y -= 19; }
      a.forEach((l, i) => text(l, M + 10, y - 13 - i * 13, 9.5)); b.forEach((l, i) => text(l, c2, y - 13 - i * 13, 9.5, sans, m.first ? ink : gray)); c.forEach((l, i) => text(l, first ? c3 : c2, y - 13 - i * 13, 9.5, m.last ? bold : sans, m.last ? ink : gray));
      y -= h; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: line });
    }
    y -= 4;
  }

  if (d.photos) {
    const load = async (p: ReportPhoto) => { const b = await get(`/postura/${p.path}`); return b && doc.embedJpg(b); };
    const pairs = (await Promise.all(d.photos.views.map(async (v) => ({ v, a: await load(v.a), b: await load(v.b) })))).filter((x): x is { v: typeof x.v; a: PDFImage; b: PDFImage } => !!x.a && !!x.b);
    const pw = 190, ph = (pw * 4) / 3, gap = 20, left = (W - 2 * pw - gap) / 2;
    section("Fotos de postura", pairs.length ? ph + 40 : 30);
    if (!pairs.length) para("As fotos deste relatório não estão mais disponíveis.", { color: gray });
    for (const { v, a, b } of pairs) {
      need(ph + 40); y -= 14; text(viewLabel(v.view), left, y, 11, bold, deep); y -= 8;
      ([[a, v.a, d.photos.before], [b, v.b, d.photos.after]] as const).forEach(([img, p, on], i) => {
        const x = left + i * (pw + gap), at = (pct: number) => y - (ph * pct) / 100, vx = x + (pw * p.lines.prumo) / 100;
        page.drawImage(img, { x, y: y - ph, width: pw, height: ph });
        page.drawLine({ start: { x: vx, y }, end: { x: vx, y: y - ph }, thickness: 1.2, color: gold });
        LEVELS.forEach(([k]) => { page.drawLine({ start: { x, y: at(p.lines[k]) }, end: { x: x + pw, y: at(p.lines[k]) }, thickness: 1.8, color: deep, opacity: 0.55 }); page.drawLine({ start: { x, y: at(p.lines[k]) }, end: { x: x + pw, y: at(p.lines[k]) }, thickness: 0.9, color: white, dashArray: [4, 3] }); });
        center(`${i ? "Depois" : "Antes"}, ${shortDate(on)}`, x + pw / 2, y - ph - 13, 9, sans, gray);
      });
      y -= ph + 18;
    }
    if (pairs.length) para("Linhas de referência desenhadas sobre as fotos. As imagens não foram alteradas.", { size: 8.5, color: gray });
  }

  if (d.notes) { section("Recados ao longo do período", 40); for (const n of d.notes) { need(34); para(shortDate(n.on), { size: 8.5, font: bold, color: accent }); para(n.text); y -= 5; } }

  // Responsável
  need(d.signer.path ? 150 : 76); y -= d.signer.path ? 26 : 40;
  if (d.signer.path) { page!.drawSvgPath(d.signer.path, { x: M, y, scale: 0.55, borderColor: ink, borderWidth: 2.2 }); y -= 80; }
  page!.drawLine({ start: { x: M, y }, end: { x: M + 230, y }, thickness: 0.8, color: gray }); y -= 2;
  para(d.signer.name, { font: bold }); para(`Fisioterapeuta, CREFITO ${d.signer.crefito}`, { size: 9.5, color: gray });

  doc.getPages().forEach((p, i, all) => {
    p.drawLine({ start: { x: M, y: 44 }, end: { x: W - M, y: 44 }, thickness: 0.6, color: gold });
    p.drawText("Reúne registros feitos no estúdio. Não substitui avaliação médica. Documento com dados de saúde: compartilhe com cuidado.", { x: M, y: 32, size: 7.2, font: sans, color: gray });
    const n = `${i + 1} de ${all.length}`; p.drawText(n, { x: W - M - sans.widthOfTextAtSize(n, 8), y: 32, size: 8, font: sans, color: gray });
  });
  const slug = d.name.split("@")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return { blob: new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }), name: `relatorio-evolucao-${slug}-${r.ends_on}.pdf` };
}
