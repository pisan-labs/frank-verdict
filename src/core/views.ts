/**
 * What the model looks at. It takes a small square, so a photo that is not
 * square is seen twice: its middle, and all of it squeezed. The two scores
 * are averaged. A square photo needs only one look.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function viewsOf(width: number, height: number): Rect[] {
  if (!(width > 0 && height > 0)) throw new Error('The photo is empty.');
  const side = Math.min(width, height);
  const middle: Rect = { x: (width - side) / 2, y: (height - side) / 2, w: side, h: side };
  const nearlySquare = Math.max(width, height) / side < 1.05;
  return nearlySquare ? [middle] : [middle, { x: 0, y: 0, w: width, h: height }];
}

/**
 * The sizes to draw on the way down to `target`. Halving step by step keeps
 * every pixel in the average; one big jump skips most of them in some
 * browsers and leaves jagged edges the model was not trained on.
 */
export function stepsDown(from: number, target: number): number[] {
  const steps: number[] = [];
  let size = target;
  while (size < from) {
    steps.unshift(size);
    size *= 2;
  }
  if (steps.length === 0) steps.push(target);
  return steps;
}

/** RGBA bytes from a canvas to the numbers the model expects. */
export function toInput(rgba: Uint8ClampedArray, mean: number, std: number): Float32Array {
  const out = new Float32Array((rgba.length / 4) * 3);
  for (let i = 0, o = 0; i < rgba.length; i += 4) {
    out[o++] = (rgba[i] - mean) / std;
    out[o++] = (rgba[i + 1] - mean) / std;
    out[o++] = (rgba[i + 2] - mean) / std;
  }
  return out;
}
