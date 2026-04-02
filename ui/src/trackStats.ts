import type { Streams } from "./types";

/**
 * Pure functions for computing track statistics at a given data-point index.
 * All functions are designed to handle edge cases (boundaries, single points)
 * without throwing.
 */

/** Return the altitude at the given index, or 0 if out of bounds. */
export function getAltitude(index: number, altitude: number[]): number {
  if (index < 0 || index >= altitude.length) return 0;
  return altitude[index];
}

/**
 * Compute the gradient (%) at the given index using a central-difference window.
 * Falls back to forward or backward difference at array edges.
 * Returns 0 for single-point arrays or zero distance change.
 */
export function getGradient(
  index: number,
  altitude: number[],
  distance: number[],
): number {
  const n = altitude.length;
  if (n <= 1) return 0;

  let lo = index - 1;
  let hi = index + 1;

  // Clamp to array bounds
  if (lo < 0) lo = 0;
  if (hi >= n) hi = n - 1;

  const dDist = distance[hi] - distance[lo];
  if (dDist === 0) return 0;

  const dAlt = altitude[hi] - altitude[lo];
  return (dAlt / dDist) * 100;
}

/**
 * Compute the pace in seconds per kilometre at the given index
 * using a central-difference window. Falls back to forward or backward
 * difference at array edges.
 * Returns 0 for single-point arrays or zero distance change.
 */
export function getPace(
  index: number,
  time: number[],
  distance: number[],
): number {
  const n = time.length;
  if (n <= 1) return 0;

  let lo = index - 1;
  let hi = index + 1;

  if (lo < 0) lo = 0;
  if (hi >= n) hi = n - 1;

  const dDist = distance[hi] - distance[lo];
  if (dDist === 0) return 0;

  const dTime = time[hi] - time[lo];
  return (dTime / dDist) * 1000;
}

/** Format a pace (seconds per km) as "M:SS". Returns "--" for 0 or invalid. */
export function formatPace(secsPerKm: number): string {
  if (!secsPerKm || secsPerKm <= 0 || !Number.isFinite(secsPerKm)) return "--";
  const mins = Math.floor(secsPerKm / 60);
  const secs = Math.round(secsPerKm % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Build a tooltip HTML string showing altitude, gradient, and pace
 * for the data point at the given index.
 */
export function formatTooltip(index: number, streams: Streams): string {
  const alt = Math.round(getAltitude(index, streams.altitude));
  const grad = getGradient(index, streams.altitude, streams.distance);
  const pace = getPace(index, streams.time, streams.distance);

  const gradSign = grad >= 0 ? "+" : "";
  const gradStr = `${gradSign}${grad.toFixed(1)}%`;
  const paceStr = formatPace(pace);

  return [
    `Altitude: ${alt} m`,
    `Gradient: ${gradStr}`,
    `Pace: ${paceStr} /km`,
  ].join("<br>");
}
