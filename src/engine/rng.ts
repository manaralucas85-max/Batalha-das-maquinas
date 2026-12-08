/**
 * Deterministic seeded PRNG (FNV-1a hash + Mulberry32) so any match seed
 * produces the exact same shuffled banknotes, inventory layout, combinations,
 * confetti trajectories, and MP4 export frame-for-frame.
 */
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface SeededRng {
  next: () => number; // [0, 1)
  int: (min: number, max: number) => number; // inclusive [min, max]
  pick: <T>(arr: readonly T[]) => T;
  shuffle: <T>(arr: readonly T[]) => T[];
}

export function createRng(seed: string | number): SeededRng {
  let state = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  if (state === 0) state = 0x9e3779b9;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    return min + Math.floor(next() * (max - min + 1));
  };

  const pick = <T>(arr: readonly T[]): T => {
    return arr[Math.floor(next() * arr.length)];
  };

  const shuffle = <T>(arr: readonly T[]): T[] => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };

  return { next, int, pick, shuffle };
}

export function generateRandomSeed(): string {
  const words = [
    'DOCE',
    'FESTA',
    'SOL',
    'ESTRELA',
    'BALA',
    'MAGIA',
    'TURBO',
    'SUPER',
    'ALEGRIA',
    'CORES',
  ];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}-${num}`;
}
