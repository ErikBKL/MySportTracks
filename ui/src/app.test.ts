import { describe, it, expect, vi } from "vitest";
import { EventBus } from "./eventBus";
import type { AppEventMap } from "./types";
import { wireEvents } from "./app";

describe("wireEvents", () => {
  it("map:hover triggers elevationChart.highlightIndex and mapController.highlightPosition", () => {
    const bus = new EventBus<AppEventMap>();
    const latlngData: [number, number][] = [
      [10, 20],
      [30, 40],
      [50, 60],
    ];

    const mockMap = {
      highlightPosition: vi.fn(),
      clearHighlight: vi.fn(),
    };
    const mockElevation = {
      highlightIndex: vi.fn(),
      clearHighlight: vi.fn(),
    };

    wireEvents(bus, mockMap, [mockElevation], latlngData);

    bus.emit("map:hover", { index: 1 });

    expect(mockElevation.highlightIndex).toHaveBeenCalledWith(1);
    // map:hover should also position the map marker at the stream latlng
    expect(mockMap.highlightPosition).toHaveBeenCalledWith([30, 40]);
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

    wireEvents(bus, mockMap, [mockElevation], [[0, 0]]);

    bus.emit("map:hoverEnd", undefined as void);

    expect(mockMap.clearHighlight).toHaveBeenCalledOnce();
    expect(mockElevation.clearHighlight).toHaveBeenCalledOnce();
  });

  it("chart:hover triggers mapController.highlightPosition and all chart highlights", () => {
    const bus = new EventBus<AppEventMap>();
    const latlngData: [number, number][] = [
      [10, 20],
      [30, 40],
    ];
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

    wireEvents(bus, mockMap, [mockElevationA, mockElevationB], latlngData);

    bus.emit("chart:hover", { index: 0 });

    expect(mockMap.highlightPosition).toHaveBeenCalledWith([10, 20]);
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

    wireEvents(bus, mockMap, [mockChart], [[0, 0]]);

    bus.emit("chart:hoverEnd", undefined as void);

    expect(mockMap.clearHighlight).toHaveBeenCalledOnce();
    expect(mockChart.clearHighlight).toHaveBeenCalledOnce();
  });
});
