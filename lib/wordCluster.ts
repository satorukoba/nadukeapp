import AsyncStorage from '@react-native-async-storage/async-storage';
import { measureTextWidth } from './wordCloudCanvas';

const STORAGE_PREFIX = 'name_word_cluster_seed_v1';

export function localDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** mulberry32 */
export function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function getDailyClusterSeed(userId: string): Promise<number> {
  const today = localDateKey();
  const key = `${STORAGE_PREFIX}:${userId}`;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; seed?: number };
      if (parsed.date === today && typeof parsed.seed === 'number') {
        return parsed.seed;
      }
    }
  } catch {
    // fall through and mint a new seed
  }

  const seed = hashStringToSeed(`${userId}:${today}:${Math.random()}`);
  await AsyncStorage.setItem(key, JSON.stringify({ date: today, seed }));
  return seed;
}

export type ClusterWordInput = {
  id: string;
  text: string;
  isMatch: boolean;
  value?: number;
};

export type ClusterWordLayout = {
  id: string;
  text: string;
  isMatch: boolean;
  x: number;
  y: number;
  fontSize: number;
  width: number;
  height: number;
  rotate: number;
  /** 0–1 weight used for styling (color intensity / font weight) */
  weight: number;
};

type SizedWord = ClusterWordInput & { value: number; weight: number; fontSize: number };

function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  pad: number,
) {
  return !(
    a.x + a.width + pad < b.x ||
    b.x + b.width + pad < a.x ||
    a.y + a.height + pad < b.y ||
    b.y + b.height + pad < a.y
  );
}

/** Word AABB fully inside circle (with small inset so glyphs don't clip). */
function fitsInCircle(
  x: number,
  y: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  radius: number,
) {
  const corners: [number, number][] = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  const r2 = radius * radius;
  return corners.every(([px, py]) => {
    const dx = px - cx;
    const dy = py - cy;
    return dx * dx + dy * dy <= r2;
  });
}

/**
 * Rank → dramatic size curve (classic word-cloud look).
 * Matches float to the top; remaining likes get an exponential decay.
 */
function assignSizes(
  words: ClusterWordInput[],
  paired: boolean,
  seed: number,
  diameter: number,
): SizedWord[] {
  const rng = createRng(seed ^ 0x9e3779b9);
  const scored = words.map((w) => ({
    ...w,
    value: typeof w.value === 'number' ? w.value : 0,
    noise: rng(),
  }));

  scored.sort((a, b) => {
    if (paired && a.isMatch !== b.isMatch) return a.isMatch ? -1 : 1;
    if (a.value !== b.value) return b.value - a.value;
    return a.noise - b.noise;
  });

  const n = scored.length;
  // Diameter-relative range so it stays dense on phones
  const maxFont = Math.round(Math.min(56, diameter * 0.22));
  const minFont = Math.max(9, Math.round(diameter * 0.035));

  return scored.map((w, i) => {
    const t = n <= 1 ? 1 : 1 - i / (n - 1);
    // Strong curve: few large heroes, many tiny fillers
    const curve = Math.pow(t, 2.15);
    let fontSize = Math.round(minFont + curve * (maxFont - minFont));
    if (paired && w.isMatch) {
      fontSize = Math.min(maxFont, Math.round(fontSize * 1.12 + (maxFont - minFont) * 0.08));
    }
    return {
      id: w.id,
      text: w.text,
      isMatch: w.isMatch,
      value: w.value || curve * 100,
      weight: curve,
      fontSize,
    };
  });
}

/**
 * Circular word cloud: Archimedean spiral from center + AABB collide,
 * constrained to a disk (reference-image style).
 */
export function layoutWordCluster(
  words: ClusterWordInput[],
  options: {
    width: number;
    height: number;
    seed: number;
    paired: boolean;
  },
): Promise<ClusterWordLayout[]> {
  const { width, height, seed, paired } = options;
  if (words.length === 0 || width <= 0 || height <= 0) {
    return Promise.resolve([]);
  }

  // Circular packing centered inside the rectangular frame
  const diameter = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;
  const radius = diameter / 2 - 6;

  const sized = assignSizes(words, paired, seed, diameter);
  const rng = createRng(seed);
  const placed: ClusterWordLayout[] = [];
  const pad = 1.5;

  for (const word of sized) {
    const tw = measureTextWidth(word.text, word.fontSize);
    const th = word.fontSize * 1.18;

    let placedWord: ClusterWordLayout | null = null;

    // Try center first for the largest words
    if (placed.length === 0) {
      const x = cx - tw / 2;
      const y = cy - th / 2;
      if (fitsInCircle(x, y, tw, th, cx, cy, radius)) {
        placedWord = {
          id: word.id,
          text: word.text,
          isMatch: word.isMatch,
          x,
          y,
          fontSize: word.fontSize,
          width: tw,
          height: th,
          rotate: 0,
          weight: word.weight,
        };
      }
    }

    if (!placedWord) {
      let angle = rng() * Math.PI * 2;
      let rad = 2;
      const maxSteps = 900;
      const angleStep = 0.32;
      const radStep = 0.55;

      for (let step = 0; step < maxSteps; step++) {
        const x = cx + Math.cos(angle) * rad - tw / 2;
        const y = cy + Math.sin(angle) * rad - th / 2;

        if (fitsInCircle(x, y, tw, th, cx, cy, radius)) {
          const candidate = { x, y, width: tw, height: th };
          const hit = placed.some((p) => overlaps(candidate, p, pad));
          if (!hit) {
            placedWord = {
              id: word.id,
              text: word.text,
              isMatch: word.isMatch,
              x,
              y,
              fontSize: word.fontSize,
              width: tw,
              height: th,
              rotate: 0,
              weight: word.weight,
            };
            break;
          }
        }

        angle += angleStep;
        rad += radStep * (0.85 + rng() * 0.3);
      }
    }

    // If still no fit, shrink once and retry near the rim
    if (!placedWord && word.fontSize > 10) {
      const fontSize = Math.max(9, Math.round(word.fontSize * 0.72));
      const sw = measureTextWidth(word.text, fontSize);
      const sh = fontSize * 1.18;
      let angle = rng() * Math.PI * 2;
      let rad = radius * 0.35;
      for (let step = 0; step < 500; step++) {
        const x = cx + Math.cos(angle) * rad - sw / 2;
        const y = cy + Math.sin(angle) * rad - sh / 2;
        if (fitsInCircle(x, y, sw, sh, cx, cy, radius)) {
          const candidate = { x, y, width: sw, height: sh };
          if (!placed.some((p) => overlaps(candidate, p, pad))) {
            placedWord = {
              id: word.id,
              text: word.text,
              isMatch: word.isMatch,
              x,
              y,
              fontSize,
              width: sw,
              height: sh,
              rotate: 0,
              weight: word.weight * 0.7,
            };
            break;
          }
        }
        angle += 0.35;
        rad += 0.7;
      }
    }

    if (placedWord) {
      placed.push(placedWord);
    }
  }

  return Promise.resolve(placed);
}
