import { describe, it, expect, vi, beforeEach } from "vitest";
import { EventBus } from "./eventBus";
import type { AppEventMap } from "./types";

// ── Leaflet mock ──────────────────────────────────────────────────────
// We mock the global L object since Leaflet is loaded via CDN at runtime.

interface MockLayer {
  addTo: ReturnType<typeof vi.fn>;
  setLatLng: ReturnType<typeof vi.fn>;
  bindPopup: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  getBounds: ReturnType<typeof vi.fn>;
}

function createMockLayer(): MockLayer {
  const layer: MockLayer = {
    addTo: vi.fn().mockReturnThis(),
    setLatLng: vi.fn().mockReturnThis(),
    bindPopup: vi.fn().mockReturnThis(),
    remove: vi.fn().mockReturnThis(),
    on: vi.fn().mockReturnThis(),
    getBounds: vi.fn().mockReturnValue([[0, 0], [1, 1]]),
  };
  return layer;
}

const mockPolyline = createMockLayer();
const mockCircleMarker = createMockLayer();
const mockMap = {
  addTo: vi.fn(),
  fitBounds: vi.fn(),
  hasLayer: vi.fn().mockReturnValue(false),
  addLayer: vi.fn(),
  removeLayer: vi.fn(),
};
const mockTileLayer = { addTo: vi.fn() };

const L = {
  map: vi.fn().mockReturnValue(mockMap),
  tileLayer: vi.fn().mockReturnValue(mockTileLayer),
  polyline: vi.fn().mockReturnValue(mockPolyline),
  circleMarker: vi.fn().mockReturnValue(mockCircleMarker),
};

// Expose on global
(globalThis as Record<string, unknown>).L = L;

// ── Import MapController AFTER setting up L mock ──────────────────────
const { MapController } = await import("./map");

describe("MapController", () => {
  let bus: EventBus<AppEventMap>;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.clearAllMocks();
    mockMap.hasLayer.mockReturnValue(false);

    bus = new EventBus<AppEventMap>();
    container = document.createElement("div");
    container.id = "map";
    document.body.appendChild(container);
  });

  it("creates a Leaflet map in the provided container", () => {
    new MapController(container, bus);
    expect(L.map).toHaveBeenCalledWith(container);
    expect(L.tileLayer).toHaveBeenCalled();
  });

  it("loadRoute adds a polyline and start/end markers", () => {
    const ctrl = new MapController(container, bus);
    const latlng: [number, number][] = [[38.5, -120.2], [40.7, -120.95]];

    ctrl.loadRoute("_p~iF~ps|U", latlng);

    expect(L.polyline).toHaveBeenCalled();
    // Start marker + end marker + position marker = 3 circleMarker calls
    expect(L.circleMarker).toHaveBeenCalledTimes(3);
    expect(mockMap.fitBounds).toHaveBeenCalled();
  });

  it("highlightPosition adds position marker to the map", () => {
    const ctrl = new MapController(container, bus);
    ctrl.loadRoute("_p~iF~ps|U", [[38.5, -120.2]]);

    ctrl.highlightPosition([38.5, -120.2]);

    expect(mockCircleMarker.setLatLng).toHaveBeenCalledWith([38.5, -120.2]);
    // Since hasLayer returns false, it should addTo
    expect(mockCircleMarker.addTo).toHaveBeenCalled();
  });

  it("clearHighlight removes position marker if present", () => {
    const ctrl = new MapController(container, bus);
    ctrl.loadRoute("_p~iF~ps|U", [[38.5, -120.2]]);

    mockMap.hasLayer.mockReturnValue(true);
    ctrl.clearHighlight();

    expect(mockMap.removeLayer).toHaveBeenCalled();
  });

  it("emits map:hover on route mousemove", () => {
    const ctrl = new MapController(container, bus);
    const latlng: [number, number][] = [[10, 20], [30, 40]];
    ctrl.loadRoute("_p~iF~ps|U", latlng);

    // Capture the mousemove handler registered on the polyline
    const onCalls = mockPolyline.on.mock.calls;
    const moveCall = onCalls.find(
      (c: [string, (...args: unknown[]) => void]) => c[0] === "mousemove",
    );
    expect(moveCall).toBeDefined();

    // Simulate the event
    const hoverSpy = vi.fn();
    bus.on("map:hover", hoverSpy);
    moveCall![1]({ latlng: { lat: 10, lng: 20 } });

    expect(hoverSpy).toHaveBeenCalledWith({ index: 0 });
  });

  it("emits map:hoverEnd on route mouseout", () => {
    const ctrl = new MapController(container, bus);
    ctrl.loadRoute("_p~iF~ps|U", [[10, 20]]);

    const onCalls = mockPolyline.on.mock.calls;
    const outCall = onCalls.find(
      (c: [string, (...args: unknown[]) => void]) => c[0] === "mouseout",
    );
    expect(outCall).toBeDefined();

    const endSpy = vi.fn();
    bus.on("map:hoverEnd", endSpy);
    outCall![1]();

    expect(endSpy).toHaveBeenCalledOnce();
  });
});
