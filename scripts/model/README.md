# How the model was made

`src/model/frank.bin` is EfficientNet-Lite0 with a new last layer. To make it
again (Python 3, about two minutes on four cores):

```bash
pip install ai-edge-litert numpy pillow scikit-learn
curl -O https://storage.googleapis.com/mediapipe-models/image_classifier/efficientnet_lite0/float32/latest/efficientnet_lite0.tflite
python3 scripts/model/train_head.py efficientnet_lite0.tflite photos head.npz
python3 scripts/model/pack.py efficientnet_lite0.tflite head.npz
```

The network's sha256 was
`6c7ab0a6e5dcbf38a8c33b960996a55a3b4300b36a018c4545801de3a3c8bde0`.

## The photos

None of them is in this repository. `photos/` held three public collections:

| Folder | From | Commit |
|---|---|---|
| `hotdog-not-hotdog-dataset` | github.com/youngsoul/hotdog-not-hotdog-dataset | `3535964` |
| `hz` | the two zip files in github.com/ajankowski/hotdog_or_not, each unpacked into a folder of its name | `7659fb7` |
| `imagenet-sample-images` | github.com/EliSchwartz/imagenet-sample-images, one photo for each ImageNet class | `bc69043` |

By their file names, the photos come from ImageNet and Food-101. **None of the
three says under what license its photos are shared.** They were used to work
out the 1,280 numbers of the last layer and to test it, and are not passed on.
If that is not good enough for some use, the original network's own "hotdog"
class works without them, at a cost: see "Why a new last layer".

## Why a new last layer

EfficientNet-Lite0 already knows a hot dog. It does not know french fries,
which are not among its 1,000 classes, and often calls them one. On the test
photos, set to call 7 or 8 of 1,032 other things a hot dog, its own class
finds about 76% of the hot dogs. The new layer finds 91% with 5.

## The test photos

- **Hot dogs (280):** the first collection's `test` and `holdout` folders hold
  300 "hot dogs". Each was looked at. 14 show none (bare sausages or buns, a
  packet, a stand, a puppy in a bun) and 6 are arguable (toys, pigs in
  blankets); those 20 are not counted.
- **Other things (1,032):** 300 from the same two folders (food, people, pets,
  furniture), 232 plates of food from the second collection's test folder that
  are not in the first, and every other ImageNet sample (500).
- Training leaves out every photo that is a test photo or nearly one.

Two cautions. The network itself was trained on ImageNet, so it may have met
some of these photos before; the 232 plates of food are the fairer test. And
the lines at 35 and 65 were chosen while looking at these results.

## The made-up picture in the test

`test/model.test.ts` scores a computed pattern, so it needs no photo. With the
original 32-bit network and the same last layer, the sum before the last
squeeze to 0..1 is -8.711.
