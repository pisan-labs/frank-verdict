# Frank Verdict

**Is it a hot dog?** Point your camera at something, or choose a photo, and
get a frank answer: "Hot dog.", "Not a hot dog." or, when it can't tell,
"Hard to say."

Will live at **https://frank-verdict.hintwise.org** (not deployed yet: see
[HANDOFF.md](HANDOFF.md)). Free, no sign-in.

<img src="docs/screenshot.png" width="260" alt="Frank Verdict on a phone. Under a drawing of a hot dog it says Hot dog, with a score and buttons to take or choose another photo." />

The idea comes from a joke in the TV series *Silicon Valley*. This app is not
connected with the series or its makers, and uses none of their names, art or
code.

## Your photo stays with you

The model runs in your browser. Photos are never uploaded or saved. Visits are
counted without cookies by HintWise's own counter, and so is each check: that
one was made, and whether it came from the camera, a file or the drawing.
Never the photo or the verdict. The web host, Netlify, also counts
visits from its own server logs.

## How well it does

Each photo gets a score from 0 to 100. From 65 it says hot dog, below 35 it
says not, and in between it says so. The score is how strongly the photo
matches, not a percent chance.

Measured on 27 December 2026 by running 1,312 photos through the built page in
Chromium (`npm run score`):

| Photos | Said hot dog | Hard to say | Said not |
|---|---|---|---|
| 280 hot dogs | **256** | 9 | 15 |
| 300 mixed: food, people, pets, furniture | 1 | 8 | **291** |
| 232 other plates of food | 3 | 11 | **218** |
| 500 assorted things and animals | 1 | 1 | **498** |

- **What it misses:** hot dogs that are small in the photo, or hidden under
  fries, cheese or lettuce.
- **What it takes for one:** a long pink-filled sandwich, two open sandwiches
  on a board, tacos in a box, a pizza, a lobster tail with carrots. No plate of
  plain fries, which the original network often gets wrong.
- **Also fooled by** toys, drawings, an empty bun, and a puppy sitting in a
  bun. (The last two were in the hot dog folder and are not in the table.)

[scripts/model/README.md](scripts/model/README.md) says where the photos came
from, how they were sorted, and two reasons to take the numbers with some salt.

## Work on it

Node 22.

```bash
npm ci
npm run dev       # local server
npm run check     # lint, types, unit tests with coverage, build
npm run e2e       # the built page in Chromium, with the real model
npm run score -- some/folder of/photos   # after a build: a score for every photo
```

Playwright needs a browser once (`npx playwright install chromium`), or set
`CHROMIUM_PATH`.

| Where | What |
|---|---|
| `src/core/verdict.ts` | the two lines, and the words of each verdict |
| `src/core/views.ts` | which parts of a photo the model sees |
| `src/core/model.ts`, `load.ts` | the network, and fetching it |
| `src/model/` | the network's layers and numbers (3.5 MB) |
| `src/ui/` | the page, the camera, the canvas |
| `scripts/model/` | how the model was made |

**The model.** EfficientNet-Lite0, with its 1,000-class last layer swapped for
one trained on hot dogs, runs on TensorFlow.js's WebAssembly engine. The first
visit fetches about 3.7 MB, after the page has shown; browsers then keep it.

**To rename it,** change the name in `index.html`, `public/404.html` and
`package.json`, and the address wherever `frank-verdict` appears.

## License

MIT for the code here. The network and the engine are under Apache 2.0 and the
font under the SIL Open Font License: [public/licenses.txt](public/licenses.txt).
