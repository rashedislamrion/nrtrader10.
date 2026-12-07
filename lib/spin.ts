import crypto from "crypto";

export const MAX_DIRECT_WHEEL_SLICES = 100;
export const SAMPLED_WHEEL_SLICES = 72;

export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  return crypto.randomInt(0, maxExclusive);
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Builds the active wheel slice list for display or spin resolution.
 * - Up to 100 participants: includes every participant cleanly.
 * - Over 100 participants: samples 72 slices while guaranteeing `requiredWinner` (if any) is placed cleanly.
 */
export function buildWheelSlices(
  allNames: string[],
  requiredWinner?: string | null
): { sliceNames: string[]; targetIndex: number } {
  if (allNames.length === 0) {
    if (requiredWinner) {
      return { sliceNames: [requiredWinner], targetIndex: 0 };
    }
    return { sliceNames: [], targetIndex: -1 };
  }

  if (allNames.length <= MAX_DIRECT_WHEEL_SLICES) {
    const sliceNames = [...allNames];
    if (requiredWinner) {
      const existingIdx = sliceNames.findIndex(
        (n) => n.toLowerCase() === requiredWinner.toLowerCase()
      );
      if (existingIdx >= 0) {
        return { sliceNames, targetIndex: existingIdx };
      }
      const insertIdx = secureRandomInt(sliceNames.length);
      sliceNames[insertIdx] = requiredWinner;
      return { sliceNames, targetIndex: insertIdx };
    }
    const targetIndex = secureRandomInt(sliceNames.length);
    return { sliceNames, targetIndex };
  }

  // Over 100 participants: sample 72 clean readable slices
  const poolWithoutWinner = requiredWinner
    ? allNames.filter((n) => n.toLowerCase() !== requiredWinner.toLowerCase())
    : allNames;

  // Reservoir-style random sample of up to SAMPLED_WHEEL_SLICES
  const targetCount = Math.min(SAMPLED_WHEEL_SLICES, allNames.length);
  const sampleCount = requiredWinner ? targetCount - 1 : targetCount;

  const sampled: string[] = [];
  for (let i = 0; i < poolWithoutWinner.length; i++) {
    if (sampled.length < sampleCount) {
      sampled.push(poolWithoutWinner[i]);
    } else {
      const j = secureRandomInt(i + 1);
      if (j < sampleCount) {
        sampled[j] = poolWithoutWinner[i];
      }
    }
  }

  const shuffled = shuffleArray(sampled);
  if (requiredWinner) {
    const targetIndex = secureRandomInt(shuffled.length + 1);
    shuffled.splice(targetIndex, 0, requiredWinner);
    return { sliceNames: shuffled, targetIndex };
  }

  const targetIndex = secureRandomInt(shuffled.length);
  return { sliceNames: shuffled, targetIndex };
}

/**
 * Computes the exact final rotation (degrees) so the 12 o'clock pointer
 * lands inside `targetIndex` with natural jitter strictly within ±20% of half a slice.
 */
export function computeSpinTargetRotation(
  currentRotation: number,
  totalSlices: number,
  targetIndex: number,
  extraTurns = 6,
  jitterFactor?: number
): number {
  const N = Math.max(1, totalSlices);
  const sliceAngle = 360 / N;
  const sliceCenter = targetIndex * sliceAngle + sliceAngle / 2;

  // Jitter strictly within ±20% of sliceAngle / 2 so it never approaches a boundary
  const maxJitter = (sliceAngle / 2) * 0.2;
  const normalizedRandom =
    typeof jitterFactor === "number" ? jitterFactor : Math.random() * 2 - 1;
  const clampedRandom = Math.max(-1, Math.min(1, normalizedRandom));
  const jitter = clampedRandom * maxJitter;

  const targetMod = (360 - ((sliceCenter + jitter) % 360) + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  const delta = (targetMod - currentMod + 360) % 360;

  return currentRotation + extraTurns * 360 + delta;
}

/**
 * Given a rotation angle in degrees, resolves which slice index is directly
 * underneath the 12 o'clock pointer. Used to mathematically verify landing accuracy.
 */
export function resolveSliceAtPointer(
  rotationDeg: number,
  totalSlices: number
): number {
  const N = Math.max(1, totalSlices);
  const sliceAngle = 360 / N;
  const localDeg = ((-rotationDeg % 360) + 360) % 360;
  return Math.floor(localDeg / sliceAngle) % N;
}
