// Prepara o vídeo no próprio aparelho: MP4 em 720p, leve e compatível com qualquer celular, e a capa.
export type ReadyVideo = { blob: Blob; ext: "mp4" | "mov" | "webm"; poster: Blob | null; seconds: number; ratio: number };
export class VideoError extends Error {}
const MAX_BYTES = 50 * 1024 * 1024;

export async function prepareVideo(file: File, maxSeconds: number, onProgress: (n: number) => void): Promise<ReadyVideo> {
  // Só no navegador: sem esta condição, a biblioteca inteira entra também no pacote do servidor, que tem limite de tamanho.
  const lib = typeof window === "undefined" ? null : await import("mediabunny");
  if (!lib) throw new VideoError("Disponível só no navegador.");
  const { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, Output, Quality } = lib;
  const open = (b: Blob) => new Input({ formats: ALL_FORMATS, source: new BlobSource(b) });
  const source = open(file);
  const track = await source.getPrimaryVideoTrack().catch(() => null);
  if (!track) throw new VideoError("Não foi possível abrir esse vídeo. Grave de novo ou escolha outro.");
  const seconds = Math.round(await source.computeDuration());
  if (seconds > maxSeconds) throw new VideoError(`O vídeo tem mais de ${maxSeconds / 60} minutos. Corte ou grave um mais curto.`);
  const w = await track.getDisplayWidth(), h = await track.getDisplayHeight();

  let blob: Blob = file, ext: ReadyVideo["ext"] = /webm/.test(file.type) ? "webm" : /quicktime/.test(file.type) ? "mov" : "mp4";
  try {
    const target = new BufferTarget();
    const side = Math.min(720, w, h), even = (n: number) => Math.round(n / 2) * 2;
    const conversion = await Conversion.init({
      input: source, output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }),
      video: { codec: "avc", width: even((w * side) / Math.min(w, h)), height: even((h * side) / Math.min(w, h)), fit: "fill", frameRate: 30, quality: new Quality({ bitrate: 1_500_000 }), forceTranscode: true, allowTransformationMetadata: false },
      audio: { codec: "aac" },
    });
    const kept = conversion.utilizedTracks, hasAudio = (await source.getAudioTracks()).length > 0;
    if (conversion.isValid && kept.some((t) => t.type === "video") && (!hasAudio || kept.some((t) => t.type === "audio"))) {
      conversion.onProgress = onProgress;
      await conversion.execute();
      if (target.buffer) { blob = new Blob([target.buffer], { type: "video/mp4" }); ext = "mp4"; }
    }
  } catch (e) { console.warn("Vídeo mantido no formato original", e); }
  if (blob.size > MAX_BYTES) throw new VideoError("O vídeo ficou grande demais para enviar. Grave um mais curto ou em qualidade menor.");

  let poster: Blob | null = null;
  try {
    const t = await open(blob).getPrimaryVideoTrack();
    const frame = t && await new CanvasSink(t, { width: Math.min(720, w) }).getCanvas(Math.min(1, seconds / 2));
    const c = frame?.canvas;
    if (c) poster = c instanceof HTMLCanvasElement ? await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82)) : await c.convertToBlob({ type: "image/jpeg", quality: 0.82 });
  } catch { /* sem capa, o vídeo continua valendo */ }
  return { blob, ext, poster, seconds: Math.max(1, seconds), ratio: Math.round((w / h) * 1000) / 1000 };
}

export const VIDEO_MIME = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm" } as const;
/** Envio com porcentagem, para o endereço assinado do armazenamento. */
export const putFile = (url: string, body: Blob, type: string, onProgress?: (n: number) => void) => new Promise<void>((ok, fail) => {
  const x = new XMLHttpRequest();
  x.open("PUT", url); x.setRequestHeader("content-type", type); x.setRequestHeader("cache-control", "max-age=31536000");
  x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
  x.onload = () => (x.status < 300 ? ok() : fail(new Error(`envio ${x.status}`))); x.onerror = () => fail(new Error("envio"));
  x.send(body);
});
