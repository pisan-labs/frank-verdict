/** The camera: open it, turn it round, close it, and say plainly why it did not open. */

export interface Camera {
  stream: MediaStream;
  /** True for a camera that faces the person, whose picture reads more naturally mirrored. */
  facesUser: boolean;
  /** True when there is another camera to turn to. */
  canFlip: boolean;
  stop(): void;
}

export type CameraFault = 'unsupported' | 'denied' | 'missing' | 'busy';

export class CameraError extends Error {
  constructor(readonly fault: CameraFault) {
    super(FAULT_WORDS[fault]);
  }
}

export const FAULT_WORDS: Record<CameraFault, string> = {
  unsupported: 'This browser won’t give the page a camera. Choose a photo instead.',
  denied: 'The camera is blocked for this page. Allow it in your browser’s site settings, or choose a photo instead.',
  missing: 'No camera found. Choose a photo instead.',
  busy: 'The camera didn’t start. Another app may be using it. Try again, or choose a photo instead.',
};

export function faultOf(err: unknown): CameraFault {
  const name = err instanceof Error || err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'missing';
  return 'busy';
}

export type Facing = 'environment' | 'user';

export async function openCamera(facing: Facing, media: MediaDevices | undefined = navigator.mediaDevices): Promise<Camera> {
  if (!media?.getUserMedia) throw new CameraError('unsupported');
  let stream: MediaStream;
  try {
    stream = await media.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 960 } } });
  } catch (err) {
    throw new CameraError(faultOf(err));
  }
  const real = stream.getVideoTracks()[0]?.getSettings().facingMode;
  // Only phones and tablets say which way a camera faces; a laptop's faces its user.
  let cameras = 1;
  try {
    cameras = (await media.enumerateDevices()).filter((d) => d.kind === 'videoinput').length;
  } catch {
    // The list is only for the turn button.
  }
  return {
    stream,
    facesUser: real !== 'environment',
    canFlip: real !== undefined && cameras > 1,
    stop: () => stream.getTracks().forEach((t) => t.stop()),
  };
}
