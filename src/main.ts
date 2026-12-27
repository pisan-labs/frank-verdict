// The light and dark switch, defined before the page's own code runs.
import './lib/hw-theme.js';
import './ui/styles.css';
import type { Classifier } from './core/model';
import info from './model/frank.json';
import { mountApp } from './ui/app';
import { openCamera } from './ui/camera';
import { inputsOf, readPhoto, readUrl, snapshot } from './ui/pixels';

let model: Promise<Classifier> | null = null;
let progress = 0;
const listeners = new Set<(share: number) => void>();

/** One download, however often it is asked for; a failed one can be tried again. */
function getModel(): Promise<Classifier> {
  model ??= import('./core/load')
    .then((m) =>
      m.loadClassifier((share) => {
        progress = share;
        for (const tell of listeners) tell(share);
      }),
    )
    .catch((err: unknown) => {
      model = null;
      progress = 0;
      throw err;
    });
  return model;
}

mountApp(document, {
  async judge(photo, onProgress) {
    let ready = false;
    listeners.add(onProgress);
    const loading = getModel().then((c) => ((ready = true), c));
    // A model that is already here should not flash "Fetching".
    await Promise.race([loading, new Promise((r) => setTimeout(r, 150))]);
    if (!ready) onProgress(progress);
    try {
      const classifier = await loading;
      // Let the page paint the photo before the work starts.
      await new Promise((r) => setTimeout(r, 30));
      const scores = await classifier.score(inputsOf(photo, classifier.size, info.mean, info.std));
      return scores.reduce((a, b) => a + b, 0) / scores.length;
    } finally {
      listeners.delete(onProgress);
    }
  },
  openCamera,
  readPhoto,
  readDrawing: () => readUrl('/hot-dog.svg'),
  snapshot,
  track: (name, props) => window.hintwise?.track?.(name, props),
});

// Fetch the model once the page has settled, so the first verdict comes quickly;
// not on a connection that asked to save data.
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
if (!saveData) {
  const start = () => setTimeout(() => void getModel().catch(() => undefined), 800);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
