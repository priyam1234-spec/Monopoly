import type { Rng } from './types.ts';

/** Small seeded PRNG (mulberry32). Good enough for a board game; the server may swap in a stronger one. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    int(maxExclusive: number): number {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return Math.floor(r * maxExclusive);
    },
  };
}

/** Fisher–Yates; returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Test helper: returns the scripted values first (each taken modulo the requested range),
 * then falls back to a seeded PRNG. Dice are rng.int(6)+1, so die value v is scripted as v-1;
 * use diceScript() to build those.
 */
export function scriptedRng(values: number[], fallbackSeed = 1): Rng {
  const queue = [...values];
  const fallback = createRng(fallbackSeed);
  return {
    int(maxExclusive: number): number {
      return queue.length ? queue.shift()! % maxExclusive : fallback.int(maxExclusive);
    },
  };
}

/** diceScript([1,1],[3,4]) → scripted ints for two rolls: 1+1 then 3+4. */
export function diceScript(...rolls: Array<[number, number]>): number[] {
  return rolls.flatMap(([a, b]) => [a - 1, b - 1]);
}
