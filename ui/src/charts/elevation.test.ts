import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventBus } from "../eventBus";
import type { AppEventMap } from "../types";
import { ElevationChart } from "./elevation";

describe("ElevationChart", () => {
  let bus: EventBus<AppEventMap>;
  let container: HTMLDivElement;
  let mockCtx: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(() => {
    vi.clearAllMocks();
    bus = new EventBus<AppEventMap>();

    container = document.createElement("div");
    // Give the container a size so getBoundingClientRect returns non-zero values.
    Object.defineProperty(container, "getBoundingClientRect", {
      value: () => ({
        width: 400,
        height: 180,
        top: 0,
        left: 0,
        right: 400,
        bottom: 180,
      }),
    });
    document.body.appendChild(container);

    // Mock the canvas context — jsdom doesn't implement Canvas fully.
    mockCtx = {
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      setLineDash: vi.fn(),
      createLinearGradient: vi.fn().mockReturnValue({
        addColorStop: vi.fn(),
      }),
      fillText: vi.fn(),
    };

    // Override createElement to return a canvas with our mock context.
    const origCreate = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = origCreate(tag);
      if (tag === "canvas") {
        (el as HTMLCanvasElement).getContext = vi.fn().mockReturnValue(mockCtx);
      }
      return el;
    });
  });

  it("loadData creates a canvas and triggers an initial draw", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([100, 200, 150], [0, 50, 100]);

    // Canvas should have been appended to the container.
    const canvas = container.querySelector("canvas");
    expect(canvas).not.toBeNull();

    // Draw should have been called (beginPath is called during drawing).
    expect(mockCtx.beginPath).toHaveBeenCalled();
  });

  it("highlightIndex redraws with a vertical bar (setLineDash called)", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([100, 200, 150], [0, 50, 100]);

    // Clear mock call counts from the initial draw.
    vi.clearAllMocks();

    chart.highlightIndex(1);

    // Dashed line for the highlight bar
    expect(mockCtx.setLineDash).toHaveBeenCalled();
    // Dot at the highlighted point
    expect(mockCtx.arc).toHaveBeenCalled();
  });

  it("clearHighlight redraws without a highlight bar", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([100, 200, 150], [0, 50, 100]);

    chart.highlightIndex(1);
    vi.clearAllMocks();

    chart.clearHighlight();

    // Should draw the chart (beginPath) but NOT draw a dashed line
    expect(mockCtx.beginPath).toHaveBeenCalled();
    expect(mockCtx.setLineDash).not.toHaveBeenCalled();
  });

  it("emits chart:hover on canvas mousemove", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([100, 200, 150], [0, 50, 100]);

    const hoverSpy = vi.fn();
    bus.on("chart:hover", hoverSpy);

    const canvas = container.querySelector("canvas")!;
    // Simulate mousemove in the middle of the chart area.
    canvas.dispatchEvent(
      new MouseEvent("mousemove", {
        clientX: 200,
        clientY: 90,
        bubbles: true,
      }),
    );

    expect(hoverSpy).toHaveBeenCalled();
    expect(hoverSpy.mock.calls[0][0]).toHaveProperty("index");
  });

  it("emits chart:hoverEnd on canvas mouseleave", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([100, 200, 150], [0, 50, 100]);

    const endSpy = vi.fn();
    bus.on("chart:hoverEnd", endSpy);

    const canvas = container.querySelector("canvas")!;
    canvas.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true }));

    expect(endSpy).toHaveBeenCalledOnce();
  });

  it("handles empty data gracefully — hides container", () => {
    const chart = new ElevationChart(container, bus);
    chart.loadData([], []);

    expect(container.style.display).toBe("none");
  });
});
