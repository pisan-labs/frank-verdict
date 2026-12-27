import { describe, expect, it } from 'vitest';
import { HOT_DOG_FROM, NOT_BELOW, points, verdictFor, WORDS } from '../src/core/verdict';

describe('verdictFor', () => {
  it('says hot dog from the upper line, not below the lower one, and hard to say between', () => {
    expect(verdictFor(1)).toBe('hotdog');
    expect(verdictFor(HOT_DOG_FROM)).toBe('hotdog');
    expect(verdictFor(HOT_DOG_FROM - 0.001)).toBe('unsure');
    expect(verdictFor(NOT_BELOW)).toBe('unsure');
    expect(verdictFor(NOT_BELOW - 0.001)).toBe('not');
    expect(verdictFor(0)).toBe('not');
  });

  it('refuses a score that is not a number, rather than calling it not a hot dog', () => {
    expect(() => verdictFor(NaN)).toThrow();
  });
});

describe('points', () => {
  it('never shows a number from the other side of a line', () => {
    expect(points(0.6499)).toBe(64);
    expect(points(0.65)).toBe(65);
    expect(points(0.3499)).toBe(34);
    expect(points(0.35)).toBe(35);
    expect(points(0)).toBe(0);
    expect(points(0.999)).toBe(100);
  });
});

it('has words for every verdict', () => {
  for (const w of Object.values(WORDS)) expect(w.title && w.line).toBeTruthy();
});
