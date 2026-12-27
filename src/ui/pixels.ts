/** Drawing with real canvases: everything here needs a browser, so e2e/ tests it. */
import { stepsDown, toInput, viewsOf, type Rect } from '../core/views';

type Source = HTMLCanvasElement | HTMLImageElement | HTMLVideoElement;

function canvas(w: number, h: number): { el: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  const ctx = el.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser can’t draw the photo.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { el, ctx };
}

/** Longest side of the copy that is kept on the page. */
const KEEP = 1280;

/** Opens a chosen photo, the right way up, as a canvas. */
export async function readPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    return await readUrl(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readUrl(url: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  if (!w || !h) throw new Error('The photo is empty.');
  const k = Math.min(1, KEEP / Math.max(w, h));
  const c = canvas(w * k, h * k);
  // A see-through picture is judged on white, as most pages would show it.
  c.ctx.fillStyle = '#fff';
  c.ctx.fillRect(0, 0, c.el.width, c.el.height);
  c.ctx.drawImage(img, 0, 0, c.el.width, c.el.height);
  return c.el;
}

/** What the square viewfinder shows: the middle of the video. */
export function snapshot(video: HTMLVideoElement): HTMLCanvasElement {
  const [w, h] = [video.videoWidth, video.videoHeight];
  if (!w || !h) throw new Error('The camera has no picture yet.');
  const side = Math.min(w, h);
  const c = canvas(side, side);
  c.ctx.drawImage(video, (w - side) / 2, (h - side) / 2, side, side, 0, 0, side, side);
  return c.el;
}

/** One part of a photo as a small square, shrunk in steps. */
function shrink(from: Source, r: Rect, size: number): Uint8ClampedArray {
  let source: Source = from;
  let rect = r;
  for (const step of stepsDown(Math.min(r.w, r.h), size)) {
    const c = canvas(step, step);
    c.ctx.drawImage(source, rect.x, rect.y, rect.w, rect.h, 0, 0, step, step);
    source = c.el;
    rect = { x: 0, y: 0, w: step, h: step };
  }
  return (source as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, size, size).data;
}

export function inputsOf(photo: HTMLCanvasElement, size: number, mean: number, std: number): Float32Array[] {
  return viewsOf(photo.width, photo.height).map((r) => toInput(shrink(photo, r, size), mean, std));
}
