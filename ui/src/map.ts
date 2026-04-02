import { EventBus } from "./eventBus";
import { decodePolyline, nearestIndex } from "./geo";
import type { AppEventMap } from "./types";

// Leaflet is loaded globally via CDN. Declare its shape for TypeScript.
declare const L: typeof import("leaflet");

/**
 * MapController manages the Leaflet map, route rendering, start/end markers,
 * and a position marker that tracks hover interactions.
 */
export class MapController {
  private map: L.Map;
  private bus: EventBus<AppEventMap>;
  private posMarker: L.CircleMarker;
  private latlngData: [number, number][] = [];

  constructor(container: HTMLElement, bus: EventBus<AppEventMap>) {
    this.bus = bus;
    this.map = L.map(container);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(this.map);

    this.posMarker = L.circleMarker([0, 0], {
      radius: 7,
      color: "#1a1a2e",
      fillColor: "#ffd166",
      fillOpacity: 1,
      weight: 2,
    });
  }

  /**
   * Decode and draw the route polyline, add start/end markers, and fit bounds.
   * Also wires up mousemove/mouseout events on the route to emit bus events.
   */
  loadRoute(polyline: string, latlngStream: [number, number][]): void {
    this.latlngData = latlngStream;
    const coords = decodePolyline(polyline);

    const route = L.polyline(coords, {
      color: "#e63946",
      weight: 4,
      opacity: 0.9,
    }).addTo(this.map);

    if (coords.length > 0) {
      L.circleMarker(coords[0] as L.LatLngExpression, {
        radius: 7,
        color: "#2d6a4f",
        fillColor: "#40916c",
        fillOpacity: 1,
        weight: 2,
      })
        .addTo(this.map)
        .bindPopup("Start");

      L.circleMarker(coords[coords.length - 1] as L.LatLngExpression, {
        radius: 7,
        color: "#9d0208",
        fillColor: "#d00000",
        fillOpacity: 1,
        weight: 2,
      })
        .addTo(this.map)
        .bindPopup("Finish");
    }

    this.map.fitBounds(route.getBounds(), { padding: [30, 30] });

    // Emit hover events when the user interacts with the route.
    route.on("mousemove", (e: L.LeafletMouseEvent) => {
      if (this.latlngData.length === 0) return;
      const idx = nearestIndex(e.latlng.lat, e.latlng.lng, this.latlngData);
      this.bus.emit("map:hover", { index: idx });
    });

    route.on("mouseout", () => {
      this.bus.emit("map:hoverEnd", undefined as void);
    });
  }

  /** Show the position marker at the given lat/lng. */
  highlightPosition(latlng: [number, number]): void {
    this.posMarker.setLatLng(latlng);
    if (!this.map.hasLayer(this.posMarker)) {
      this.posMarker.addTo(this.map);
    }
  }

  /** Remove the position marker from the map. */
  clearHighlight(): void {
    if (this.map.hasLayer(this.posMarker)) {
      this.map.removeLayer(this.posMarker);
    }
  }
}
