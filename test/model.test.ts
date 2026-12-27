import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as tf from '@tensorflow/tfjs-core';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildClassifier, readAll, unpack, type ConvLayer, type ModelInfo } from '../src/core/model';
import json from '../src/model/frank.json';

const info = json as unknown as ModelInfo;
const file = readFileSync('src/model/frank.bin');
const bin = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;

beforeAll(async () => {
  setWasmPaths(`${resolve('node_modules/@tensorflow/tfjs-backend-wasm/dist')}/`);
  expect(await tf.setBackend('wasm')).toBe(true);
  await tf.ready();
});

/** The same made-up picture that scripts/model/README.md scores with the original model. */
function pattern(size: number): Float32Array {
  const out = new Float32Array(size * size * 3);
  let o = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (const v of [(x * 3 + y) % 256, (x + y * 5) % 256, Math.floor((x * y) / 64) % 256]) out[o++] = (v - info.mean) / info.std;
    }
  }
  return out;
}

describe('the packed model', () => {
  it('has the bytes its layers ask for, and no channel of zeros', () => {
    expect(bin.byteLength).toBe(info.bytes);
    const convs = info.layers.filter((l): l is ConvLayer => l.op !== 'add');
    expect(convs).toHaveLength(49);
    expect(info.layers).toHaveLength(58);
    for (const l of convs) expect(unpack(bin, l).every(Number.isFinite)).toBe(true);
  });

  it('agrees with the original 32-bit model on a made-up picture', async () => {
    const classifier = buildClassifier(info, bin);
    const [score] = await classifier.score([pattern(info.size)]);
    // -8.711 is the original's answer before the last squeeze to 0..1.
    expect(Math.log(score / (1 - score))).toBeCloseTo(-8.711, 0);
    classifier.dispose();
  });

  it('gives one score for each input, frees what it used, and is repeatable', async () => {
    const before = tf.memory().numTensors;
    const classifier = buildClassifier(info, bin);
    const loaded = tf.memory().numTensors;
    const flat = new Float32Array(info.size * info.size * 3);
    const [a, b, c] = await classifier.score([flat, pattern(info.size), flat]);
    expect(a).toBe(c);
    expect(a).not.toBe(b);
    expect(tf.memory().numTensors).toBe(loaded);
    classifier.dispose();
    expect(tf.memory().numTensors).toBe(before);
  });

  it('refuses a file of the wrong length', () => {
    expect(() => buildClassifier(info, bin.slice(4))).toThrow(/bytes/);
  });
});

describe('readAll', () => {
  const bytes = (n: number) => new Uint8Array(n).fill(7);

  it('joins the pieces and says how far it is', async () => {
    const seen: number[] = [];
    const body = new ReadableStream({
      start(c) {
        c.enqueue(bytes(3));
        c.enqueue(bytes(1));
        c.close();
      },
    });
    const out = await readAll(new Response(body), 4, (s) => seen.push(s));
    expect([...new Uint8Array(out)]).toEqual([7, 7, 7, 7]);
    expect(seen).toEqual([0.75, 1]);
  });

  it('refuses an error page, a short file and a long one', async () => {
    const quiet = () => undefined;
    await expect(readAll(new Response('no', { status: 404 }), 2, quiet)).rejects.toThrow('404');
    await expect(readAll(new Response(bytes(3)), 4, quiet)).rejects.toThrow('short');
    await expect(readAll(new Response(bytes(5)), 4, quiet)).rejects.toThrow('longer');
  });

  it('works where a response has no stream', async () => {
    const plain = { ok: true, status: 200, body: null, arrayBuffer: async () => bytes(2).buffer } as unknown as Response;
    expect((await readAll(plain, 2, () => undefined)).byteLength).toBe(2);
  });
});
