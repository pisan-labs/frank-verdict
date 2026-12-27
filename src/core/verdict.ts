/**
 * From a score to a verdict. The model gives each photo a score from 0 to 1.
 * The two lines were set on test photos (README, "How well it does"): above
 * the upper one it says hot dog, below the lower one it says not, and in
 * between it says so instead of guessing.
 */
export type Verdict = 'hotdog' | 'not' | 'unsure';

export const HOT_DOG_FROM = 0.65;
export const NOT_BELOW = 0.35;

export function verdictFor(score: number): Verdict {
  if (!Number.isFinite(score)) throw new Error('The model gave no score.');
  if (score >= HOT_DOG_FROM) return 'hotdog';
  return score < NOT_BELOW ? 'not' : 'unsure';
}

/** A whole number from 0 to 100 that never contradicts the verdict beside it. */
export function points(score: number): number {
  const p = Math.round(score * 100);
  if (score < NOT_BELOW) return Math.min(p, Math.round(NOT_BELOW * 100) - 1);
  if (score < HOT_DOG_FROM) return Math.min(p, Math.round(HOT_DOG_FROM * 100) - 1);
  return p;
}

export const WORDS: Record<Verdict, { title: string; line: string }> = {
  hotdog: { title: 'Hot dog.', line: 'Sausage, bun, the lot.' },
  not: { title: 'Not a hot dog.', line: 'Whatever it is, it is not that.' },
  unsure: { title: 'Hard to say.', line: 'Move closer, fill the square and try again.' },
};
