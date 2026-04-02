import { describe, it, expect } from "vitest";
import { decodePolyline, nearestIndex } from "./geo";

describe("decodePolyline", () => {
  it("decodes a known encoded polyline to lat/lng pairs", () => {
    // The string "_p~iF~ps|U_ulLnnqC_mqNvxq`@" encodes three points:
    //   [38.5, -120.2], [40.7, -120.95], [43.252, -126.453]
    const points = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");

    expect(points).toHaveLength(3);
    expect(points[0][0]).toBeCloseTo(38.5, 4);
    expect(points[0][1]).toBeCloseTo(-120.2, 4);
    expect(points[1][0]).toBeCloseTo(40.7, 4);
    expect(points[1][1]).toBeCloseTo(-120.95, 4);
    expect(points[2][0]).toBeCloseTo(43.252, 4);
    expect(points[2][1]).toBeCloseTo(-126.453, 4);
  });

  it("returns an empty array for an empty string", () => {
    expect(decodePolyline("")).toEqual([]);
  });
});

describe("nearestIndex", () => {
  const latlngData: [number, number][] = [
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
  ];

  it("returns the index of an exact match", () => {
    expect(nearestIndex(2, 2, latlngData)).toBe(2);
  });

  it("returns the closest point for a midpoint query", () => {
    // (1.1, 1.1) is closest to index 1 = [1, 1]
    expect(nearestIndex(1.1, 1.1, latlngData)).toBe(1);
  });

  it("handles a single-element array", () => {
    expect(nearestIndex(99, 99, [[5, 5]])).toBe(0);
  });

  it("returns the first closest when equidistant", () => {
    // (0.5, 0.5) is equidistant from [0,0] and [1,1]; first wins
    expect(nearestIndex(0.5, 0.5, latlngData)).toBe(0);
  });
});
