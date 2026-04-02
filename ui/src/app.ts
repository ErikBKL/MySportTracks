import { EventBus } from "./eventBus";
import { fetchActivityDetail } from "./api";
import { MapController } from "./map";
import { ElevationChart } from "./charts/elevation";
import { formatTooltip } from "./trackStats";
import type { AppEventMap, Streams } from "./types";

/** Interfaces for the modules, used by wireEvents for testability. */
export interface MapModule {
  highlightPosition(latlng: [number, number], tooltip?: string): void;
  clearHighlight(): void;
}

export interface ChartModule {
  highlightIndex(index: number): void;
  clearHighlight(): void;
}

/**
 * Wire event bus subscriptions between the map and all chart modules.
 * Extracted as a pure function for testability.
 */
export function wireEvents(
  bus: EventBus<AppEventMap>,
  mapCtrl: MapModule,
  charts: ChartModule[],
  streams: Streams,
): void {
  const latlngData = streams.latlng;

  bus.on("map:hover", ({ index }) => {
    for (const chart of charts) {
      chart.highlightIndex(index);
    }
    if (index >= 0 && index < latlngData.length) {
      const tooltip = formatTooltip(index, streams);
      mapCtrl.highlightPosition(latlngData[index], tooltip);
    }
  });

  bus.on("map:hoverEnd", () => {
    mapCtrl.clearHighlight();
    for (const chart of charts) {
      chart.clearHighlight();
    }
  });

  bus.on("chart:hover", ({ index }) => {
    if (index >= 0 && index < latlngData.length) {
      const tooltip = formatTooltip(index, streams);
      mapCtrl.highlightPosition(latlngData[index], tooltip);
    }
    for (const chart of charts) {
      chart.highlightIndex(index);
    }
  });

  bus.on("chart:hoverEnd", () => {
    mapCtrl.clearHighlight();
    for (const chart of charts) {
      chart.clearHighlight();
    }
  });
}

// ── Bootstrap ─────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");

  if (!id) {
    document.body.textContent = "Missing ?id= parameter";
    return;
  }

  const mapEl = document.getElementById("map");
  const elevEl = document.getElementById("elevation-chart");

  if (!mapEl || !elevEl) {
    console.error("Missing #map or #elevation-chart element");
    return;
  }

  const bus = new EventBus<AppEventMap>();
  const mapCtrl = new MapController(mapEl, bus);
  const elevChart = new ElevationChart(elevEl, bus);

  try {
    const data = await fetchActivityDetail(id);

    // Set the page title
    const header = document.getElementById("header");
    if (header) header.textContent = data.name;
    document.title = `${data.name} — Route Map`;

    mapCtrl.loadRoute(data.polyline, data.streams.latlng);
    elevChart.loadData(data.streams.altitude, data.streams.distance);

    wireEvents(bus, mapCtrl, [elevChart], data.streams);
  } catch (err) {
    console.error("Failed to load activity:", err);
    document.body.textContent = `Error loading activity: ${err}`;
  }
}

main();
