/**
 * The model: EfficientNet-Lite0 with a last layer of its own (README, "The
 * model"). scripts/model/pack.py writes frank.json, the list of layers, and
 * frank.bin, their numbers. This file turns the numbers back into tensors and
 * runs the layers in order.
 */
import * as tf from '@tensorflow/tfjs-core';

export interface ConvLayer {
  op: 'conv' | 'depthwise';
  /** [height, width, in, out], or [height, width, channels, 1] for depthwise. */
  shape: [number, number, number, number];
  stride: number;
  relu6: boolean;
  /** Byte offsets into frank.bin: int8 weights, then a float32 scale and bias for each output channel. */
  weights: number;
  scale: number;
  bias: number;
}

export interface AddLayer {
  op: 'add';
  /** The earlier layer whose output is added to the one just before. */
  with: number;
}

export interface ModelInfo {
  size: number;
  mean: number;
  std: number;
  bytes: number;
  layers: (ConvLayer | AddLayer)[];
  head: { weights: number; length: number; bias: number };
}

const outChannels = (l: ConvLayer): number => (l.op === 'depthwise' ? l.shape[2] : l.shape[3]);

/** int8 weights times their channel's scale. */
export function unpack(bin: ArrayBuffer, layer: ConvLayer): Float32Array {
  const count = layer.shape.reduce((a, b) => a * b, 1);
  const channels = outChannels(layer);
  const ints = new Int8Array(bin, layer.weights, count);
  const scale = new Float32Array(bin, layer.scale, channels);
  const out = new Float32Array(count);
  // The output channel is the fastest-moving index in both layouts.
  for (let i = 0; i < count; i++) out[i] = ints[i] * scale[i % channels];
  return out;
}

export interface Classifier {
  size: number;
  /** One score from 0 to 1 for each square photo, given as size x size x 3 numbers. */
  score(inputs: readonly Float32Array[]): Promise<number[]>;
  dispose(): void;
}

export function buildClassifier(info: ModelInfo, bin: ArrayBuffer): Classifier {
  if (bin.byteLength !== info.bytes) throw new Error(`The model file has ${bin.byteLength} bytes, not ${info.bytes}.`);

  const weights = info.layers.map((l) => {
    if (l.op === 'add') return null;
    return {
      filter: tf.tensor4d(unpack(bin, l), l.shape),
      bias: tf.tensor1d(new Float32Array(bin, l.bias, outChannels(l))),
    };
  });
  const headWeights = new Float32Array(bin, info.head.weights, info.head.length);

  function features(x: tf.Tensor4D): tf.Tensor2D {
    const outputs: tf.Tensor4D[] = [];
    let last = x;
    info.layers.forEach((l, i) => {
      if (l.op === 'add') {
        last = tf.add(last, outputs[l.with]);
      } else {
        const w = weights[i]!;
        const args = { x: last, filter: w.filter, bias: w.bias, strides: l.stride, pad: 'same' as const, activation: l.relu6 ? ('relu6' as const) : ('linear' as const) };
        last = l.op === 'conv' ? tf.fused.conv2d(args) : tf.fused.depthwiseConv2d(args);
      }
      outputs.push(last);
    });
    return tf.mean(last, [1, 2]) as tf.Tensor2D;
  }

  return {
    size: info.size,
    async score(inputs) {
      const scores: number[] = [];
      for (const input of inputs) {
        const out = tf.tidy(() => features(tf.tensor4d(input, [1, info.size, info.size, 3])));
        const f = await out.data();
        out.dispose();
        let sum = info.head.bias;
        for (let i = 0; i < headWeights.length; i++) sum += f[i] * headWeights[i];
        scores.push(1 / (1 + Math.exp(-sum)));
      }
      return scores;
    },
    dispose() {
      for (const w of weights) {
        w?.filter.dispose();
        w?.bias.dispose();
      }
    },
  };
}

/** Reads a response to the end, saying how far it is. */
export async function readAll(res: Response, total: number, onProgress: (share: number) => void): Promise<ArrayBuffer> {
  if (!res.ok) throw new Error(`The model answered ${res.status}.`);
  if (!res.body) return res.arrayBuffer();
  const out = new Uint8Array(total);
  let at = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > total) throw new Error('The model file is longer than expected.');
    out.set(value, at);
    at += value.length;
    onProgress(at / total);
  }
  if (at !== total) throw new Error('The model file was cut short.');
  return out.buffer;
}
