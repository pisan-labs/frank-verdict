// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, type Parts } from '../src/ui/app';
import { CameraError, type Camera } from '../src/ui/camera';

const body = /<body>([\s\S]*)<\/body>/.exec(readFileSync('index.html', 'utf8'))![1];
const $ = (id: string) => document.getElementById(id) as HTMLElement;
const settle = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
const seen = (id: string) => !$(id).hidden;

let parts: { [K in keyof Parts]: ReturnType<typeof vi.fn> };
let cam: { stop: ReturnType<typeof vi.fn> } & Omit<Camera, 'stop'>;
let ac: AbortController;

beforeEach(() => {
  // A fresh document listener set for each mount.
  ac?.abort();
  ac = new AbortController();
  const add = Document.prototype.addEventListener;
  vi.spyOn(document, 'addEventListener').mockImplementation((t: string, l: unknown) => add.call(document, t, l as EventListener, { signal: ac.signal }));
  document.body.innerHTML = body;
  HTMLMediaElement.prototype.play = vi.fn(async () => undefined);
  Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', { configurable: true, writable: true, value: null });
  cam = { stream: {} as MediaStream, facesUser: false, canFlip: true, stop: vi.fn() };
  const canvas = () => document.createElement('canvas');
  parts = {
    judge: vi.fn(async () => 0.97),
    openCamera: vi.fn(async () => cam),
    readPhoto: vi.fn(async () => canvas()),
    readDrawing: vi.fn(async () => canvas()),
    snapshot: vi.fn(canvas),
    track: vi.fn(),
  };
  mountApp(document, parts as unknown as Parts);
});

function pick(name = 'a.jpg'): void {
  Object.defineProperty($('file'), 'files', { configurable: true, value: [new File(['x'], name, { type: 'image/jpeg' })] });
  $('file').dispatchEvent(new Event('change'));
}

describe('a chosen photo', () => {
  it('gets a verdict with its score, and offers another', async () => {
    pick();
    await settle();
    expect($('status').textContent).toContain('Hot dog.');
    expect($('status').textContent).toContain('Hot dog score: 97 out of 100');
    expect($('tray').dataset.verdict).toBe('hotdog');
    expect($('choose').textContent).toBe('Choose another');
    expect(document.activeElement).toBe($('choose'));
    expect(seen('drawing')).toBe(false);
  });

  it('is counted by where it came from, never by what it was', async () => {
    pick('secret-name.jpg');
    await settle();
    expect(parts.track.mock.calls).toEqual([['check', { from: 'file' }]]);
  });

  it.each([
    [0.02, 'Not a hot dog.'],
    [0.5, 'Hard to say.'],
  ])('scoring %f is "%s"', async (score, words) => {
    parts.judge.mockResolvedValue(score);
    pick();
    await settle();
    expect(document.querySelector('.verdict')!.textContent).toBe(words);
  });

  it('that cannot be opened is explained', async () => {
    parts.readPhoto.mockRejectedValue(new Error('bad'));
    pick('a.heic');
    await settle();
    expect($('problem').textContent).toContain('Try a JPEG or PNG');
    expect(seen('drawing')).toBe(true);
  });

  it('can be dropped or pasted', async () => {
    const f = new File(['x'], 'a.png', { type: 'image/png' });
    $('tray').dispatchEvent(new Event('dragover', { cancelable: true }));
    expect($('tray').classList.contains('over')).toBe(true);
    $('tray').dispatchEvent(new Event('dragleave'));
    $('tray').dispatchEvent(Object.assign(new Event('drop', { cancelable: true }), { dataTransfer: { files: [f] } }));
    await settle();
    document.dispatchEvent(Object.assign(new Event('paste'), { clipboardData: { files: [f] } }));
    document.dispatchEvent(Object.assign(new Event('paste'), { clipboardData: { files: [] } }));
    await settle();
    expect(parts.readPhoto).toHaveBeenCalledTimes(2);
  });

  it('opens the file picker from the button', () => {
    const click = vi.spyOn($('file'), 'click').mockImplementation(() => undefined);
    $('choose').click();
    expect(click).toHaveBeenCalled();
  });
});

describe('the wait', () => {
  it('says how far the model is, in tenths, then that it is looking', async () => {
    let tell = (_: number) => {};
    parts.judge.mockImplementation((_p: unknown, on: (n: number) => void) => ((tell = on), new Promise(() => undefined)));
    pick();
    await settle();
    expect($('status').textContent).toBe('Looking…');
    tell(0.42);
    expect($('status').textContent).toContain('40%');
    tell(1);
    expect($('status').textContent).toBe('Looking…');
    expect(seen('use-camera')).toBe(false);
  });

  it('ending in a failed download gives no verdict, and can be tried again', async () => {
    parts.judge.mockRejectedValueOnce(new Error('offline'));
    pick();
    await settle();
    expect(document.querySelector('.verdict')).toBeNull();
    expect($('problem').textContent).toContain('there is no verdict');
    $('problem').querySelector('button')!.click();
    await settle();
    expect($('status').textContent).toContain('Hot dog.');
    expect(seen('problem')).toBe(false);
  });

  it('drops the answer to a photo that has been replaced', async () => {
    let answerFirst = (_: number) => {};
    parts.judge.mockImplementationOnce(() => new Promise((r) => (answerFirst = r)));
    pick();
    await settle();
    parts.judge.mockResolvedValue(0.01);
    pick();
    await settle();
    answerFirst(0.99);
    await settle();
    expect(document.querySelector('.verdict')!.textContent).toBe('Not a hot dog.');
  });
});

describe('the camera', () => {
  it('opens, checks what it sees, and is switched off', async () => {
    $('use-camera').click();
    await settle();
    expect($('tray').dataset.state).toBe('camera');
    expect(seen('flip')).toBe(true);
    $('shoot').click();
    await settle();
    expect(cam.stop).toHaveBeenCalled();
    expect($('status').textContent).toContain('Hot dog.');
    expect($('use-camera').textContent).toBe('Take another');
    expect(document.activeElement).toBe($('use-camera'));
  });

  it('turns to the other camera', async () => {
    $('use-camera').click();
    await settle();
    $('flip').click();
    await settle();
    expect(parts.openCamera.mock.calls.map((c) => c[0])).toEqual(['environment', 'user']);
    expect(cam.stop).toHaveBeenCalledTimes(1);
  });

  it('that is refused leaves the photo button and says so', async () => {
    parts.openCamera.mockRejectedValue(new CameraError('denied'));
    $('use-camera').click();
    await settle();
    expect($('problem').textContent).toContain('blocked');
    expect(seen('choose')).toBe(true);
    expect(($('use-camera') as HTMLButtonElement).disabled).toBe(false);
  });

  it('that fails in an unknown way is not a blank screen', async () => {
    parts.openCamera.mockRejectedValue(new Error('?'));
    $('use-camera').click();
    await settle();
    expect($('problem').textContent).toContain('didn’t start');
  });

  it('is switched off by Cancel, and by leaving the tab', async () => {
    $('use-camera').click();
    await settle();
    $('cancel').click();
    expect(cam.stop).toHaveBeenCalledTimes(1);
    expect($('tray').dataset.state).toBe('start');
    $('use-camera').click();
    await settle();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cam.stop).toHaveBeenCalledTimes(2);
  });

  it('that opens after the person has left the tab is switched straight off', async () => {
    let open = (_: unknown) => {};
    parts.openCamera.mockImplementationOnce(() => new Promise((r) => (open = r)));
    $('use-camera').click();
    const tab = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    open(cam);
    await settle();
    expect(cam.stop).toHaveBeenCalledTimes(1);
    expect($('tray').dataset.state).toBe('start');
    expect(seen('problem')).toBe(false);
    tab.mockReturnValue('visible');
    $('use-camera').click();
    await settle();
    expect($('tray').dataset.state).toBe('camera');
    expect(cam.stop).toHaveBeenCalledTimes(1);
  });

  it('that opens after Cancel is switched straight off', async () => {
    let open = (_: unknown) => {};
    parts.openCamera.mockImplementation(() => new Promise((r) => (open = r)));
    $('use-camera').click();
    pick();
    await settle();
    open(cam);
    await settle();
    expect(cam.stop).toHaveBeenCalled();
    expect($('tray').dataset.state).toBe('verdict');
  });

  it('with no picture yet asks for a second', async () => {
    $('use-camera').click();
    await settle();
    parts.snapshot.mockImplementation(() => {
      throw new Error('empty');
    });
    $('shoot').click();
    expect($('problem').textContent).toContain('Give it a second');
  });
});

describe('the drawing', () => {
  it('can be checked', async () => {
    $('sample').click();
    await settle();
    expect(parts.track).toHaveBeenCalledWith('check', { from: 'drawing' });
    expect(document.querySelector('#photo canvas')!.getAttribute('aria-label')).toBe('Our drawing of a hot dog');
  });

  it('says when it did not load', async () => {
    parts.readDrawing.mockRejectedValue(new Error('offline'));
    $('sample').click();
    await settle();
    expect($('problem').textContent).toContain('didn’t load');
  });
});

it('stops at once when the page lacks a part', () => {
  $('flip').remove();
  expect(() => mountApp(document, parts as unknown as Parts)).toThrow('#flip');
});
