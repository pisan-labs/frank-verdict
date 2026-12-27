"""Pack the hot dog model for the browser.

Reads EfficientNet-Lite0 (float32 .tflite) and the trained last layer
(head.npz from train_head.py), and writes src/model/frank.json and
src/model/frank.bin. Convolution weights become int8, one scale for each
output channel; biases, scales and the last layer stay float32. The original
1,000-class last layer is dropped, which takes a quarter off the file.

    python3 scripts/model/pack.py efficientnet_lite0.tflite head.npz
"""
import json
import pathlib
import sys

import numpy as np
from ai_edge_litert import schema_py_generated as T

OUT = pathlib.Path(__file__).resolve().parents[2] / "src" / "model"


def pack(tflite: str, head: str) -> None:
    model = T.ModelT.InitFromPackedBuf(open(tflite, "rb").read(), 0)
    graph = model.subgraphs[0]

    def data(t: int) -> np.ndarray:
        tensor = graph.tensors[t]
        return np.frombuffer(bytes(model.buffers[tensor.buffer].data), np.float32).reshape(tensor.shape)

    blob = bytearray()

    def put(a: np.ndarray) -> int:
        while len(blob) % 4:
            blob.append(0)
        at = len(blob)
        blob.extend(a.tobytes())
        return at

    layers, made = [], {int(graph.inputs[0]): -1}
    for op in graph.operators:
        code = model.operatorCodes[op.opcodeIndex]
        kind = max(code.builtinCode, code.deprecatedBuiltinCode)
        o = op.builtinOptions
        if kind in (T.BuiltinOperator.CONV_2D, T.BuiltinOperator.DEPTHWISE_CONV_2D):
            depthwise = kind == T.BuiltinOperator.DEPTHWISE_CONV_2D
            assert o.padding == T.Padding.SAME and o.strideW == o.strideH and o.dilationWFactor == 1
            assert o.fusedActivationFunction in (0, T.ActivationFunctionType.RELU6)
            assert made[int(op.inputs[0])] == len(layers) - 1, "not a chain"
            w = data(op.inputs[1])
            # tflite [out,h,w,in] or [1,h,w,ch] -> tfjs [h,w,in,out] or [h,w,ch,1]; one scale per output channel
            w = w.transpose(1, 2, 3, 0)
            axis = 2 if depthwise else 3
            other = tuple(i for i in range(4) if i != axis)
            scale = np.maximum(np.abs(w).max(axis=other), 1e-12) / 127
            shape = [1, 1, 1, 1]
            shape[axis] = -1
            q = np.clip(np.round(w / scale.reshape(shape)), -127, 127).astype(np.int8)
            layers.append({
                "op": "depthwise" if depthwise else "conv",
                "shape": [int(x) for x in w.shape],
                "stride": int(o.strideW),
                "relu6": bool(o.fusedActivationFunction),
                "weights": put(q),
                "scale": put(scale.astype(np.float32)),
                "bias": put(data(op.inputs[2]).astype(np.float32)),
            })
        elif kind == T.BuiltinOperator.ADD:
            a, b = (made[int(i)] for i in op.inputs)
            assert max(a, b) == len(layers) - 1
            layers.append({"op": "add", "with": min(a, b)})
        else:
            break  # average pool, reshape, the 1,000-class layer, softmax
        made[int(op.outputs[0])] = len(layers) - 1

    h = np.load(head)
    meta = {
        "size": int(graph.tensors[graph.inputs[0]].shape[1]),
        "mean": 127,
        "std": 128,
        "layers": layers,
        "head": {"weights": put(h["w"].astype(np.float32)), "length": int(h["w"].size), "bias": float(h["b"])},
    }
    meta["bytes"] = len(blob)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "frank.bin").write_bytes(bytes(blob))
    (OUT / "frank.json").write_text(json.dumps(meta, separators=(",", ":")) + "\n")
    print(f"{len(layers)} layers, {len(blob):,} bytes")


if __name__ == "__main__":
    pack(*sys.argv[1:3])
