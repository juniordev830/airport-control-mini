/** Deterministic air-traffic rules, independently testable without Phaser. */
export type Point = Readonly<{ x: number; y: number }>;
export type MissionState = 'active' | 'victory' | 'failure';

function validatePoint(point: Point): void {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new RangeError('Point coordinates must be finite');
  }
}

export function distance(a: Point, b: Point): number {
  validatePoint(a);
  validatePoint(b);
  const result = Math.hypot(a.x - b.x, a.y - b.y);
  if (!Number.isFinite(result)) throw new RangeError('Distance must be finite');
  return result;
}

/** Move by at most speed*deltaSeconds; never overshoot the target. */
export function moveToward(from: Point, target: Point, speed: number, deltaSeconds: number): Point {
  if (!Number.isFinite(speed) || !Number.isFinite(deltaSeconds) || speed < 0 || deltaSeconds < 0) {
    throw new RangeError('Speed and elapsed time must be finite and nonnegative');
  }
  const separation = distance(from, target);
  if (separation === 0) return { ...target };
  const fraction = Math.min(1, speed * deltaSeconds / separation);
  return { x: from.x + (target.x - from.x) * fraction, y: from.y + (target.y - from.y) * fraction };
}

export function withinRadius(a: Point, b: Point, radius: number): boolean {
  return radius >= 0 && Number.isFinite(radius) && distance(a, b) <= radius;
}

/** Only an aircraft granted clearance can land safely. */
export function landingResult(cleared: boolean): 'landed' | 'missed' {
  return cleared ? 'landed' : 'missed';
}

/**
 * Derive the mission state from completed outcomes.
 * handled counts all resolved operations and cannot be less than landed + missed.
 */
export function missionState(landed: number, missed: number, handled: number, target: number, maxMisses: number): MissionState {
  if (!Number.isSafeInteger(landed) || !Number.isSafeInteger(missed) || !Number.isSafeInteger(handled) ||
      !Number.isSafeInteger(target) || !Number.isSafeInteger(maxMisses) ||
      landed < 0 || missed < 0 || handled < 0 || target <= 0 || maxMisses <= 0 ||
      !Number.isSafeInteger(landed + missed) || handled < landed + missed) {
    throw new RangeError('Invalid mission counters');
  }
  if (missed >= maxMisses) return 'failure';
  if (landed >= target) return 'victory';
  if (handled >= target + maxMisses - 1) return 'failure';
  return 'active';
}

/**
 * Estimated seconds until the aircraft enters the landing circle.
 * Speed and radius must be finite; this is a constant-speed game estimate.
 */
export function estimatedArrivalSeconds(from: Point, runway: Point, speed: number, radius = 0): number {
  if (!Number.isFinite(speed) || speed <= 0 || !Number.isFinite(radius) || radius < 0) {
    throw new RangeError('Arrival estimate requires finite positions, positive speed and nonnegative radius');
  }
  return Math.max(0, distance(from, runway) - radius) / speed;
}

/** The radar selects the nearest aircraft within the pointer's game-space hit area. */
export function closestPending<T extends { position: Point; cleared: boolean }>(
  aircraft: readonly T[], pointer: Point, radius = 31
): T | undefined {
  let closest: T | undefined;
  let nearest = Number.POSITIVE_INFINITY;
  for (const plane of aircraft) {
    if (plane.cleared) continue;
    const d = distance(plane.position, pointer);
    if (d < nearest) { nearest = d; closest = plane; }
  }
  return closest && nearest < radius ? closest : undefined;
}
