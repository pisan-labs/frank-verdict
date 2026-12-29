/**
 * The one screen: a tray that holds the drawing, the camera or the photo, the
 * verdict under it, and two buttons. The browser parts come in as `Parts`, so
 * the tests can stand in for the camera and the model.
 */
import { points, verdictFor, WORDS, HOT_DOG_FROM, NOT_BELOW } from '../core/verdict';
import { CameraError, type Camera, type Facing } from './camera';

export interface Parts {
  /** Scores a photo. Loads the model first if it has to, saying how far it is. */
  judge(photo: HTMLCanvasElement, onProgress: (share: number) => void): Promise<number>;
  openCamera(facing: Facing): Promise<Camera>;
  readPhoto(file: Blob): Promise<HTMLCanvasElement>;
  readDrawing(): Promise<HTMLCanvasElement>;
  snapshot(video: HTMLVideoElement): HTMLCanvasElement;
  track(name: string, props: Record<string, string>): void;
}

type From = 'camera' | 'file' | 'drawing';
type State = 'start' | 'camera' | 'checking' | 'verdict';

export function mountApp(doc: Document, parts: Parts): void {
  const $ = <T extends HTMLElement>(id: string): T => {
    const el = doc.getElementById(id);
    if (!el) throw new Error(`#${id} is missing from the page`);
    return el as T;
  };
  const tray = $('tray');
  const video = $<HTMLVideoElement>('video');
  const drawing = $('drawing');
  const holder = $('photo');
  const flip = $<HTMLButtonElement>('flip');
  const status = $('status');
  const problem = $('problem');
  const useCamera = $<HTMLButtonElement>('use-camera');
  const shoot = $<HTMLButtonElement>('shoot');
  const choose = $<HTMLButtonElement>('choose');
  const cancel = $<HTMLButtonElement>('cancel');
  const file = $<HTMLInputElement>('file');
  const sample = $<HTMLButtonElement>('sample');

  let state: State = 'start';
  let camera: Camera | null = null;
  let facing: Facing = 'environment';
  /** Goes up with every new act, so an answer to an older one is dropped. */
  let turn = 0;
  let lastPhoto: { photo: HTMLCanvasElement; from: From } | null = null;

  function show(next: State): void {
    state = next;
    tray.dataset.state = next;
    drawing.hidden = next !== 'start';
    video.hidden = next !== 'camera';
    holder.hidden = next !== 'checking' && next !== 'verdict';
    flip.hidden = next !== 'camera' || !camera?.canFlip;
    useCamera.hidden = next === 'camera' || next === 'checking';
    shoot.hidden = next !== 'camera';
    choose.hidden = next === 'camera' || next === 'checking';
    cancel.hidden = next !== 'camera';
    sample.hidden = next !== 'start';
    useCamera.textContent = next === 'verdict' ? 'Take another' : 'Use the camera';
    choose.textContent = next === 'verdict' ? 'Choose another' : 'Choose a photo';
    if (next !== 'verdict') delete tray.dataset.verdict;
  }

  function complain(text: string, retry?: () => void): void {
    problem.replaceChildren(text);
    if (retry) {
      const again = doc.createElement('button');
      again.type = 'button';
      again.className = 'quiet';
      again.textContent = 'Try again';
      again.addEventListener('click', retry);
      problem.append(' ', again);
    }
    problem.hidden = false;
  }

  function clear(): void {
    problem.hidden = true;
    problem.replaceChildren();
    status.replaceChildren();
  }

  function stopCamera(): void {
    camera?.stop();
    camera = null;
    video.srcObject = null;
  }

  async function startCamera(): Promise<void> {
    const mine = ++turn;
    clear();
    stopCamera();
    useCamera.disabled = true;
    try {
      const opened = await parts.openCamera(facing);
      if (mine !== turn) return opened.stop();
      // The person may have changed tabs while it was opening. Asked now, not
      // when the tab was left: a permission prompt can hide the page for a moment.
      if (doc.visibilityState === 'hidden') {
        opened.stop();
        return show('start');
      }
      camera = opened;
      video.srcObject = opened.stream;
      video.classList.toggle('mirrored', opened.facesUser);
      show('camera');
      await video.play();
      shoot.focus({ preventScroll: true });
    } catch (err) {
      if (mine !== turn) return;
      stopCamera();
      show('start');
      complain(err instanceof CameraError ? err.message : new CameraError('busy').message);
    } finally {
      useCamera.disabled = false;
    }
  }

  function wait(text: string): void {
    const p = doc.createElement('p');
    p.className = 'waiting';
    p.textContent = text;
    status.replaceChildren(p);
  }

  async function check(photo: HTMLCanvasElement, from: From): Promise<void> {
    const mine = ++turn;
    clear();
    lastPhoto = { photo, from };
    photo.setAttribute('role', 'img');
    photo.setAttribute('aria-label', from === 'drawing' ? 'Our drawing of a hot dog' : 'Your photo');
    holder.replaceChildren(photo);
    stopCamera();
    show('checking');
    wait('Looking…');
    let said = -1;
    try {
      const score = await parts.judge(photo, (share) => {
        // Every tenth, so a screen reader is not flooded.
        const tenth = Math.floor(share * 10) * 10;
        if (mine !== turn || tenth === said) return;
        said = tenth;
        wait(tenth < 100 ? `Fetching the model, first time only… ${tenth}%` : 'Looking…');
      });
      if (mine !== turn) return;
      deliver(score);
      parts.track('check', { from });
    } catch {
      if (mine !== turn) return;
      show('start');
      status.replaceChildren();
      complain('The model didn’t load, so there is no verdict. Check your connection.', () => {
        if (lastPhoto) void check(lastPhoto.photo, lastPhoto.from);
      });
    }
  }

  function deliver(score: number): void {
    const verdict = verdictFor(score);
    const p = points(score);
    show('verdict');
    tray.dataset.verdict = verdict;
    const title = doc.createElement('p');
    title.className = 'verdict';
    title.dataset.verdict = verdict;
    title.textContent = WORDS[verdict].title;
    const line = doc.createElement('p');
    line.className = 'verdict-line';
    line.textContent = WORDS[verdict].line;
    const meter = doc.createElement('div');
    meter.className = 'meter';
    meter.setAttribute('aria-hidden', 'true');
    for (const at of [NOT_BELOW, HOT_DOG_FROM]) {
      const mark = doc.createElement('i');
      mark.style.setProperty('left', `${at * 100}%`);
      meter.append(mark);
    }
    const dot = doc.createElement('b');
    dot.style.setProperty('left', `${p}%`);
    meter.append(dot);
    const said = doc.createElement('p');
    said.className = 'score';
    said.textContent = `Hot dog score: ${p} out of 100`;
    status.replaceChildren(title, line, meter, said);
    (lastPhoto?.from === 'camera' ? useCamera : choose).focus({ preventScroll: true });
  }

  async function take(blob: Blob): Promise<void> {
    const mine = ++turn;
    clear();
    try {
      const photo = await parts.readPhoto(blob);
      if (mine === turn) await check(photo, 'file');
    } catch {
      if (mine !== turn) return;
      stopCamera();
      show('start');
      complain('This browser can’t open that file as a photo. Try a JPEG or PNG.');
    }
  }

  useCamera.addEventListener('click', () => void startCamera());
  flip.addEventListener('click', () => {
    facing = facing === 'environment' ? 'user' : 'environment';
    void startCamera();
  });
  shoot.addEventListener('click', () => {
    try {
      void check(parts.snapshot(video), 'camera');
    } catch {
      complain('The camera has no picture yet. Give it a second.');
    }
  });
  cancel.addEventListener('click', () => {
    turn++;
    clear();
    stopCamera();
    show('start');
    useCamera.focus();
  });
  choose.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const picked = file.files?.[0];
    // Emptied, so choosing the same photo again still counts as a change.
    file.value = '';
    if (picked) void take(picked);
  });
  sample.addEventListener('click', () => {
    const mine = ++turn;
    clear();
    parts.readDrawing().then(
      (photo) => (mine === turn ? check(photo, 'drawing') : undefined),
      () => (mine === turn ? complain('The drawing didn’t load. Check your connection.') : undefined),
    );
  });

  tray.addEventListener('dragover', (e) => {
    e.preventDefault();
    tray.classList.add('over');
  });
  tray.addEventListener('dragleave', () => tray.classList.remove('over'));
  tray.addEventListener('drop', (e) => {
    e.preventDefault();
    tray.classList.remove('over');
    const dropped = e.dataTransfer?.files[0];
    if (dropped) void take(dropped);
  });
  doc.addEventListener('paste', (e) => {
    const pasted = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
    if (pasted) void take(pasted);
  });
  // The camera's light should not stay on behind another tab.
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden' && state === 'camera') {
      turn++;
      stopCamera();
      show('start');
    }
  });

  show('start');
}
