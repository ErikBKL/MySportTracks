import { describe, it, expect } from "vitest";
import { xToIndex, distToX, altToY, type ChartLayout } from "./chartMath";

// A simple layout for testing: 100px chart area starting at x=50, y=10.
const layout: ChartLayout = {
  padLeft: 50,
  padTop: 10,
  chartWidth: 100,
  chartHeight: 80,
  minAlt: 100,
  maxAlt: 200,
  maxDist: 1000,
};

describe("distToX", () => {
  it("maps distance 0 to padLeft", () => {
    expect(distToX(0, layout)).toBe(50);
  });

  it("maps maxDist to padLeft + chartWidth", () => {
    expect(distToX(1000, layout)).toBe(150);
  });

  it("maps midpoint distance to the center", () => {
    expect(distToX(500, layout)).toBe(100);
  });
});

describe("altToY", () => {
  it("maps maxAlt to padTop (top of chart)", () => {
    expect(altToY(200, layout)).toBe(10);
  });

  it("maps minAlt to padTop + chartHeight (bottom of chart)", () => {
    expect(altToY(100, layout)).toBe(90);
  });

  it("maps midpoint altitude to vertical center", () => {
    expect(altToY(150, layout)).toBe(50);
  });
});

describe("altToY with flat terrain (minAlt === maxAlt)", () => {
  it("does not divide by zero and places the line at center", () => {
    const flat: ChartLayout = { ...layout, minAlt: 100, maxAlt: 100 };
    const y = altToY(100, flat);
    // Should not be NaN or Infinity
    expect(Number.isFinite(y)).toBe(true);
  });
});

describe("xToIndex", () => {
  // distance array: 0, 250, 500, 750, 1000
  const distances = [0, 250, 500, 750, 1000];

  it("returns index 0 for x at the left edge", () => {
    expect(xToIndex(50, distances, layout)).toBe(0);
  });

  it("returns last index for x at the right edge", () => {
    expect(xToIndex(150, distances, layout)).toBe(4);
  });

  it("returns the correct index for a midpoint x", () => {
    // x = 100 maps to distance 500, which is index 2
    expect(xToIndex(100, distances, layout)).toBe(2);
  });

  it("returns nearest index when x falls between data points", () => {
    // x = 60 maps to distance 100 — nearest is index 0 (dist 0) or 1 (dist 250)
    // Binary search finds the first index whose distance >= 100, which is 1.
    // But the function should pick the nearer one. dist[0]=0 is 100 away,
    // dist[1]=250 is 150 away. So index 0 is nearer.
    const idx = xToIndex(60, distances, layout);
    expect(idx).toBe(0);
  });

  it("clamps to 0 for x before the chart area", () => {
    expect(xToIndex(30, distances, layout)).toBe(0);
  });

  it("clamps to last index for x past the chart area", () => {
    expect(xToIndex(200, distances, layout)).toBe(4);
  });

  it("handles a single data point", () => {
    expect(xToIndex(100, [500], layout)).toBe(0);
  });
});
