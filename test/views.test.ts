import { describe, expect, it } from 'vitest';
import { stepsDown, toInput, viewsOf } from '../src/core/views';

describe('viewsOf', () => {
  it('looks once at a square photo', () => {
    expect(viewsOf(500, 500)).toEqual([{ x: 0, y: 0, w: 500, h: 500 }]);
    expect(viewsOf(500, 510)).toHaveLength(1);
  });
  it('looks at the middle and at all of a wide or tall one', () => {
    expect(viewsOf(800, 600)).toEqual([
      { x: 100, y: 0, w: 600, h: 600 },
      { x: 0, y: 0, w: 800, h: 600 },
    ]);
    expect(viewsOf(300, 900)[0]).toEqual({ x: 0, y: 300, w: 300, h: 300 });
  });
  it('refuses an empty photo', () => {
    expect(() => viewsOf(0, 10)).toThrow();
  });
});

describe('stepsDown', () => {
  it('at most halves at each step and ends at the target', () => {
    expect(stepsDown(1000, 224)).toEqual([896, 448, 224]);
    expect(stepsDown(448, 224)).toEqual([224]);
    expect(stepsDown(449, 224)).toEqual([448, 224]);
  });
  it('goes straight to the target from a smaller photo', () => {
    expect(stepsDown(100, 224)).toEqual([224]);
    expect(stepsDown(224, 224)).toEqual([224]);
  });
});

it('toInput scales the colours and drops the see-through part', () => {
  expect([...toInput(new Uint8ClampedArray([127, 255, 0, 9, 1, 2, 3, 255]), 127, 128)]).toEqual([
    0, 1, -127 / 128, -126 / 128, -125 / 128, -124 / 128,
  ]);
});
