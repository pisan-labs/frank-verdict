/**
 * Fetches the model and starts the engine, once. All of it comes from this
 * site: the weights, and the WebAssembly that runs them.
 */
import * as tf from '@tensorflow/tfjs-core';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import plainWasm from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url';
import simdWasm from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url';
import weightsUrl from '../model/frank.bin?url';
import info from '../model/frank.json';
import { buildClassifier, readAll, type Classifier, type ModelInfo } from './model';

// Said once, before the first start: after a start that failed, TensorFlow.js
// throws when it is told again, which would make every later try fail too.
setWasmPaths({
  'tfjs-backend-wasm.wasm': plainWasm,
  'tfjs-backend-wasm-simd.wasm': simdWasm,
  // Used only by pages with cross-origin isolation, which this one is not.
  'tfjs-backend-wasm-threaded-simd.wasm': simdWasm,
});

export async function loadClassifier(onProgress: (share: number) => void): Promise<Classifier> {
  const model = info as unknown as ModelInfo;
  const [bin, started] = await Promise.all([
    fetch(weightsUrl).then((res) => readAll(res, model.bytes, onProgress)),
    tf.setBackend('wasm'),
  ]);
  if (!started) throw new Error('WebAssembly did not start.');
  await tf.ready();
  return buildClassifier(model, bin);
}
