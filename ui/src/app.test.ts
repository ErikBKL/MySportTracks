import { describe, it, expect, vi } from "vitest";
import { EventBus } from "./eventBus";
import type { AppEventMap, Streams } from "./types";
import { wireEvents } from "./app";

const testStreams: Streams = {
  latlng: [
    [10, 20],
    [30, 40],
    [50, 60],
  ],
  altitude: [100, 110, 120],
  distance: [0, 100, 200],
  time: [0, 30, 60],
};

describe("wireEvents", () => {
  it("map:hover triggers chart highlight and map highlight with tooltip", () => {
    const bus = new EventBus<AppEventMap>();
    const mockMap = {
      highlightPosition: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockElevation = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };

    wireEvents(bus, mockMap, [mockElevation], testStreams);

    bus.emit("map:hover", { index: 1 });

    expect(mockElevation.highlightIndex).toHaveBeenCalledWith(1);
    // Called with latlng AND a tooltip string
    expect(mockMap.highlightPosition).toHaveBeenCalledWith(
      [30, 40],
      expect.stringContaining("110"),
    );
  });

  it("map:hoverEnd clears all highlights", () => {
    const bus = new EventBus<AppEventMap>();
    const mockMap = {
      highlightPosition: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockElevation = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };

    wireEvents(bus, mockMap, [mockElevation], testStreams);

    bus.emit("map:hoverEnd", undefined as void);

    expect(mockMap.clearHighlight).toHaveBeenCalledOnce();
    expect(mockElevation.clearHighlight).toHaveBeenCalledOnce();
  });

  it("chart:hover triggers map highlight with tooltip and all chart highlights", () => {
    const bus = new EventBus<AppEventMap>();
    const mockMap = {
      highlightPosition: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockElevationA = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockElevationB = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };

    wireEvents(bus, mockMap, [mockElevationA, mockElevationB], testStreams);

    bus.emit("chart:hover", { index: 0 });

    // Called with latlng AND tooltip
    expect(mockMap.highlightPosition).toHaveBeenCalledWith(
      [10, 20],
      expect.stringContaining("100"),
    );
    expect(mockElevationA.highlightIndex).toHaveBeenCalledWith(0);
    expect(mockElevationB.highlightIndex).toHaveBeenCalledWith(0);
  });

  it("chart:hoverEnd clears all highlights", () => {
    const bus = new EventBus<AppEventMap>();
    const mockMap = {
      highlightPosition: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockChart = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };

    wireEvents(bus, mockMap, [mockChart], testStreams);

    bus.emit("chart:hoverEnd", undefined as void);

    expect(mockMap.clearHighlight).toHaveBeenCalledOnce();
    expect(mockChart.clearHighlight).toHaveBeenCalledOnce();
  });
});
