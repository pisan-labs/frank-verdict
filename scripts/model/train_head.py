"""Train the last layer that turns EfficientNet-Lite0 into a hot dog checker.

The network itself is not changed. Each photo goes through it once per view,
and a logistic regression learns hot dog or not from the 1,280 numbers that
come out before its original last layer. scripts/model/README.md says where
the photos come from, which are left out and why.

    python3 scripts/model/train_head.py efficientnet_lite0.tflite PHOTOS head.npz
"""
import hashlib
import pathlib
import random
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter, ImageOps
from sklearn.linear_model import LogisticRegression

SIZE = 224
HOT_DOG_CLASS = 934  # "hotdog" in the original 1,000 classes
_net = None


def features(job):
    """One photo's plain views (middle, whole) and, for training, two altered ones."""
    global _net
    tflite, path, altered = job
    if _net is None:
        from ai_edge_litert.interpreter import Interpreter

        it = Interpreter(tflite, num_threads=1, experimental_preserve_all_tensors=True)
        it.allocate_tensors()
        last = next(o for o in it._get_ops_details() if o["op_name"] == "FULLY_CONNECTED")
        _net = it, last["inputs"][0], it.get_input_details()[0]["index"], it.get_output_details()[0]["index"]
    it, feature, inp, out = _net
    photo = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    w, h = photo.size
    side = min(w, h)
    middle = photo.crop(((w - side) // 2, (h - side) // 2, (w - side) // 2 + side, (h - side) // 2 + side))
    views = [v.resize((SIZE, SIZE), Image.BILINEAR, reducing_gap=3) for v in (middle, photo)]
    if altered:
        r = random.Random(hashlib.sha256(pathlib.Path(path).name.encode()).digest())
        for square in (False, True):
            k = r.uniform(0.7, 1)
            a, b = int(w * k), int(h * k)
            if square:
                a = b = min(a, b)
            x, y = r.randint(0, w - a), r.randint(0, h - b)
            v = photo.crop((x, y, x + a, y + b)).rotate(r.uniform(-20, 20), Image.BILINEAR, fillcolor=(127, 127, 127))
            if r.random() < 0.5:
                v = ImageOps.mirror(v)
            v = v.resize((SIZE, SIZE), Image.BILINEAR, reducing_gap=3)
            for change in (ImageEnhance.Brightness, ImageEnhance.Contrast, ImageEnhance.Color):
                v = change(v).enhance(r.uniform(0.65, 1.35))
            if r.random() < 0.25:
                v = v.filter(ImageFilter.GaussianBlur(r.uniform(0.5, 1.8)))
            views.append(v)
    rows, chance = [], []
    for v in views:
        it.set_tensor(inp, (np.asarray(v, np.float32)[None] - 127) / 128)
        it.invoke()
        rows.append(it.get_tensor(feature).ravel().copy())
        chance.append(float(it.get_tensor(out)[0][HOT_DOG_CLASS]))
    return np.array(rows), sum(chance[:2]) / 2


def unit(a):
    return a / np.linalg.norm(a, axis=-1, keepdims=True)


def main(tflite, photos, out):
    root = pathlib.Path(photos)
    a, b, c = root / "hotdog-not-hotdog-dataset", root / "hz", root / "imagenet-sample-images"

    def files(*folders):
        return [str(f) for d in folders for f in sorted(d.iterdir()) if f.suffix.lower() in (".jpg", ".jpeg")]

    hot = [f for f in files(a / "train/hot_dog", b / "train/train/hot_dog") if "frankfurter" not in f]
    things = [f for f in files(c) if "_hotdog." not in f]
    other = files(a / "train/not_hot_dog", b / "train/train/not_hot_dog") + things[1::2]
    tests = files(a / "test/hot_dog", a / "holdout/hot_dog", a / "test/not_hot_dog", a / "holdout/not_hot_dog", b / "test/test/not_hot_dog") + things[::2]

    with ProcessPoolExecutor() as pool:
        def run(paths, altered):
            return list(pool.map(features, [(tflite, p, altered) for p in paths], chunksize=16))

        x_hot, x_other, x_test = run(hot, True), run(other, True), run(tests, False)

    seen = unit(np.array([v[1] for v, _ in x_test]))

    def fresh(v):  # no photo that is, or nearly is, a test photo
        return (seen @ unit(v[1])).max() < 0.94

    # Some "hot dogs" in the collections are bare sausages, buns or packets.
    # The original network's own hot dog class weeds most of them out.
    x_hot = [v for v, p in x_hot if p > 0.05 and fresh(v)]
    x_other = [v for v, _ in x_other if fresh(v)]
    x = np.concatenate(x_hot + x_other)
    y = np.repeat([1] * len(x_hot) + [0] * len(x_other), 4)
    mean, spread = x.mean(0), x.std(0) + 0.05
    fit = LogisticRegression(C=0.003, max_iter=3000).fit((x - mean) / spread, y)
    w = fit.coef_[0] / spread
    np.savez(out, w=w, b=fit.intercept_[0] - (mean * w).sum())
    print(f"trained on {len(x_hot)} hot dogs and {len(x_other)} other photos")


if __name__ == "__main__":
    main(*sys.argv[1:4])
