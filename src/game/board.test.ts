// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { BOARD_ORDER, areNeighbors, isArc, neighbors } from './board.ts';
import type { Section } from './types.ts';

describe('board', () => {
  it('har alla 20 sektioner en gång', () => {
    expect(new Set(BOARD_ORDER).size).toBe(20);
  });

  it.each<[Section, Section, boolean]>([
    [20, 1, true],
    [5, 20, true],
    [12, 5, true],
    [20, 18, false],
    [1, 4, false],
  ])('areNeighbors(%i, %i) = %s', (a, b, want) => {
    expect(areNeighbors(a, b)).toBe(want);
    expect(areNeighbors(b, a)).toBe(want);
  });

  it('neighbors ger moturs och medurs granne', () => {
    expect(neighbors(20)).toEqual([5, 1]);
    expect(neighbors(5)).toEqual([12, 20]);
  });

  it.each<[Section[], boolean]>([
    [[20, 1, 18], true],
    [[18, 20, 1], true],
    [[5, 20, 1], true],
    [[12, 5, 20], true],
    [[20, 1, 4], false],
    [[20, 18, 4], false],
    [[20, 20, 1], false],
    [[], false],
    [[7], true],
    [[...BOARD_ORDER], true],
    [BOARD_ORDER.filter((s) => s !== 9 && s !== 12), true],
    [BOARD_ORDER.filter((s) => s !== 14 && s !== 12), false],
  ])('isArc(%j) = %s', (secs, want) => {
    expect(isArc(secs)).toBe(want);
  });
});
