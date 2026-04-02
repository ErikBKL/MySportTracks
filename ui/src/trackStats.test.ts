import { describe, it, expect } from "vitest";
import {
  getAltitude,
  getGradient,
  getPace,
  formatPace,
  formatTooltip,
} from "./trackStats";
import type { Streams } from "./types";

describe("getAltitude", () => {
  it("returns the altitude at the given index", () => {
    expect(getAltitude(1, [100, 200, 300])).toBe(200);
  });

  it("returns 0 for out-of-bounds index", () => {
    expect(getAltitude(5, [100])).toBe(0);
  });
});

describe("getGradient", () => {
  it("computes gradient as a percentage using a small window", () => {
    // altitude: 100, 110, 120  distance: 0, 100, 200
    // gradient at index 1: (120-100)/(200-0) * 100 = 10%
    const grad = getGradient(1, [100, 110, 120], [0, 100, 200]);
    expect(grad).toBeCloseTo(10, 1);
  });

  it("handles the first index (forward difference)", () => {
    const grad = getGradient(0, [100, 120], [0, 100]);
    expect(grad).toBeCloseTo(20, 1);
  });

  it("handles the last index (backward difference)", () => {
    const grad = getGradient(2, [100, 110, 130], [0, 100, 200]);
    expect(grad).toBeCloseTo(20, 1);
  });

  it("returns 0 for flat terrain", () => {
    expect(getGradient(1, [100, 100, 100], [0, 100, 200])).toBe(0);
  });

  it("returns 0 for a single data point", () => {
    expect(getGradient(0, [100], [0])).toBe(0);
  });

  it("returns negative gradient for descent", () => {
    const grad = getGradient(1, [200, 150, 100], [0, 100, 200]);
    expect(grad).toBeCloseTo(-50, 1);
  });
});

describe("getPace", () => {
  it("computes pace in seconds per km", () => {
    // time: 0, 300, 600  distance: 0, 1000, 2000
    // At index 1: (600-0)/(2000-0) * 1000 = 300 sec/km
    const pace = getPace(1, [0, 300, 600], [0, 1000, 2000]);
    expect(pace).toBeCloseTo(300, 0);
  });

  it("handles the first index (forward difference)", () => {
    const pace = getPace(0, [0, 60], [0, 200]);
    // (60-0)/(200-0)*1000 = 300 sec/km
    expect(pace).toBeCloseTo(300, 0);
  });

  it("handles the last index (backward difference)", () => {
    const pace = getPace(1, [0, 60], [0, 200]);
    expect(pace).toBeCloseTo(300, 0);
  });

  it("returns 0 for zero distance change (standing still)", () => {
    expect(getPace(1, [0, 10, 20], [100, 100, 100])).toBe(0);
  });

  it("returns 0 for a single data point", () => {
    expect(getPace(0, [0], [0])).toBe(0);
  });
});

describe("formatPace", () => {
  it("formats 340 seconds as 5:40", () => {
    expect(formatPace(340)).toBe("5:40");
  });

  it("formats 300 seconds as 5:00", () => {
    expect(formatPace(300)).toBe("5:00");
  });

  it("formats 65 seconds as 1:05", () => {
    expect(formatPace(65)).toBe("1:05");
  });

  it("returns -- for 0 pace", () => {
    expect(formatPace(0)).toBe("--");
  });
});

describe("formatTooltip", () => {
  const streams: Streams = {
    latlng: [[0, 0], [1, 1], [2, 2]],
    altitude: [100, 110, 120],
    distance: [0, 100, 200],
    time: [0, 30, 60],
  };

  it("returns a string containing altitude, gradient, and pace", () => {
    const html = formatTooltip(1, streams);
    expect(html).toContain("110");      // altitude
    expect(html).toContain("%");         // gradient
    expect(html).toContain(":");         // pace format M:SS
  });

  it("handles index 0 without errors", () => {
    const html = formatTooltip(0, streams);
    expect(html).toContain("100");
  });
});
