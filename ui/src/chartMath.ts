/**
 * Pure functions for mapping between data coordinates and pixel coordinates
 * in the elevation chart canvas.
 */

/** Describes the chart's pixel layout and data range. */
export interface ChartLayout {
  padLeft: number;
  padTop: number;
  chartWidth: number;
  chartHeight: number;
  minAlt: number;
  maxAlt: number;
  maxDist: number;
}

/** Map a distance value (metres) to an x pixel coordinate. */
export function distToX(distance: number, layout: ChartLayout): number {
  return layout.padLeft + (distance / layout.maxDist) * layout.chartWidth;
}

/**
 * Map an altitude value (metres) to a y pixel coordinate.
 * Higher altitude = smaller y (top of canvas).
 * If minAlt === maxAlt (flat terrain), the line is placed at the vertical centre.
 */
export function altToY(altitude: number, layout: ChartLayout): number {
  const range = layout.maxAlt - layout.minAlt;
  if (range === 0) {
    return layout.padTop + layout.chartHeight / 2;
  }
  return (
    layout.padTop +
    layout.chartHeight -
    ((altitude - layout.minAlt) / range) * layout.chartHeight
  );
}

/**
 * Map an x pixel coordinate on the chart to the nearest data-point index
 * in the distance array, using binary search refined with neighbour comparison.
 *
 * Values outside the chart area are clamped to the first or last index.
 */
export function xToIndex(
  x: number,
  distances: number[],
  layout: ChartLayout,
): number {
  if (distances.length <= 1) return 0;

  // Convert x → distance
  let frac = (x - layout.padLeft) / layout.chartWidth;
  if (frac < 0) frac = 0;
  if (frac > 1) frac = 1;
  const targetDist = frac * layout.maxDist;

  // Binary search for the first index whose distance >= targetDist
  let lo = 0;
  let hi = distances.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (distances[mid] < targetDist) lo = mid + 1;
    else hi = mid;
  }

  // lo is the first index >= targetDist. Check if the previous index is closer.
  if (lo > 0) {
    const dPrev = Math.abs(distances[lo - 1] - targetDist);
    const dCurr = Math.abs(distances[lo] - targetDist);
    if (dPrev <= dCurr) return lo - 1;
  }

  return lo;
}
