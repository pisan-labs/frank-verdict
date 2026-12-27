import { describe, expect, it, vi } from 'vitest';
import { CameraError, FAULT_WORDS, faultOf, openCamera } from '../src/ui/camera';

function media(facingMode: string | undefined, cameras: number, fail?: unknown) {
  const track = { stop: vi.fn(), getSettings: () => ({ facingMode }) };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const getUserMedia = vi.fn(async (_c: MediaStreamConstraints) => {
    if (fail) throw fail;
    return stream;
  });
  const enumerateDevices = vi.fn(async () => Array.from({ length: cameras }, () => ({ kind: 'videoinput' })));
  return { track, getUserMedia, enumerateDevices, devices: { getUserMedia, enumerateDevices } as unknown as MediaDevices };
}
const named = (name: string) => Object.assign(new Error(name), { name });

describe('openCamera', () => {
  it('asks for the back camera and never for sound', async () => {
    const m = media('environment', 2);
    const cam = await openCamera('environment', m.devices);
    expect(m.getUserMedia.mock.calls[0][0]).toMatchObject({ audio: false, video: { facingMode: { ideal: 'environment' } } });
    expect(cam).toMatchObject({ facesUser: false, canFlip: true });
    cam.stop();
    expect(m.track.stop).toHaveBeenCalled();
  });

  it('mirrors a laptop camera and offers no turning', async () => {
    const cam = await openCamera('environment', media(undefined, 2).devices);
    expect(cam).toMatchObject({ facesUser: true, canFlip: false });
  });

  it('opens even when the list of cameras is refused', async () => {
    const m = media('user', 2);
    m.enumerateDevices.mockRejectedValue(new Error('no'));
    expect(await openCamera('user', m.devices)).toMatchObject({ canFlip: false });
  });

  it('says plainly why it did not open', async () => {
    await expect(openCamera('environment', {} as MediaDevices)).rejects.toMatchObject({ fault: 'unsupported' });
    await expect(openCamera('environment', media(undefined, 0, named('NotAllowedError')).devices)).rejects.toBeInstanceOf(CameraError);
    expect(faultOf(named('NotAllowedError'))).toBe('denied');
    expect(faultOf(named('NotFoundError'))).toBe('missing');
    expect(faultOf(named('NotReadableError'))).toBe('busy');
    expect(faultOf('?')).toBe('busy');
    for (const words of Object.values(FAULT_WORDS)) expect(words).toMatch(/hoose a photo instead/);
  });
});
