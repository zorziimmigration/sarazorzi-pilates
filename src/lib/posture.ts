/** Fotos de postura. A imagem guardada nunca é alterada: as linhas são desenhadas por cima. */
export const VIEWS = [["frente", "De frente"], ["costas", "De costas"], ["direita", "Lado direito"], ["esquerda", "Lado esquerdo"]] as const;
export type PostureView = (typeof VIEWS)[number][0];
export const viewLabel = (v: string) => VIEWS.find(([k]) => k === v)?.[1] ?? v;
/** Posição de cada linha, em % da imagem. */
export type PostureLines = { prumo: number; ombros: number; quadril: number; joelhos: number };
export const LEVELS = [["ombros", "Ombros"], ["quadril", "Quadril"], ["joelhos", "Joelhos"]] as const;
export type PosturePhoto = { id: string; taken_on: string; view: PostureView; path: string; lines: PostureLines; shared_with_student: boolean };
export const PHOTO_SELECT = "id, taken_on, view, path, lines, shared_with_student";
/** Tamanho guardado: 3 por 4, em pé. */
export const PHOTO_W = 1200, PHOTO_H = 1600;
export const datesOf = (photos: { taken_on: string }[]) => [...new Set(photos.map((p) => p.taken_on))].sort();
