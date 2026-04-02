import { EventBus } from "../eventBus";
import type { AppEventMap } from "../types";
import {
  distToX,
  altToY,
  xToIndex,
  type ChartLayout,
} from "../chartMath";

/**
 * ElevationChart renders an altitude-vs-distance profile on a canvas
 * and emits chart:hover / chart:hoverEnd events for cross-module interaction.
 */
export class ElevationChart {
  private bus: EventBus<AppEventMap>;
  private container: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;

  private altitudeData: number[] = [];
  private distanceData: number[] = [];
  private layout!: ChartLayout;

  private static PAD = { top: 15, right: 15, bottom: 28, left: 50 };

  constructor(container: HTMLElement, bus: EventBus<AppEventMap>) {
    this.container = container;
    this.bus = bus;
  }

  /** Load altitude and distance arrays and draw the chart. */
  loadData(altitude: number[], distance: number[]): void {
    if (altitude.length === 0 || distance.length === 0) {
      this.container.style.display = "none";
      return;
    }

    this.altitudeData = altitude;
    this.distanceData = distance;

    this.canvas = document.createElement("canvas");
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    this.canvas.style.display = "block";
    this.canvas.style.cursor = "crosshair";
    this.container.appendChild(this.canvas);

    const ctxOrNull = this.canvas.getContext("2d");
    if (!ctxOrNull) return;
    this.ctx = ctxOrNull;

    this.computeLayout();
    this.draw(null);
    this.bindEvents();

    window.addEventListener("resize", () => {
      this.computeLayout();
      this.draw(null);
    });
  }

  /** Highlight the data point at the given index. */
  highlightIndex(index: number): void {
    this.draw(index);
  }

  /** Clear any highlight. */
  clearHighlight(): void {
    this.draw(null);
  }

  // ── Private ─────────────────────────────────────────────────────────

  private computeLayout(): void {
    const pad = ElevationChart.PAD;
    const rect = this.container.getBoundingClientRect();

    const rawMin = Math.min(...this.altitudeData);
    const rawMax = Math.max(...this.altitudeData);
    let range = rawMax - rawMin;
    if (range < 10) range = 10;

    this.layout = {
      padLeft: pad.left,
      padTop: pad.top,
      chartWidth: rect.width - pad.left - pad.right,
      chartHeight: rect.height - pad.top - pad.bottom,
      minAlt: rawMin - range * 0.05,
      maxAlt: rawMax + range * 0.05,
      maxDist: this.distanceData[this.distanceData.length - 1],
    };
  }

  private draw(hlIdx: number | null): void {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.container.getBoundingClientRect();
    const { padLeft: pl, padTop: pt, chartWidth: cw, chartHeight: ch } =
      this.layout;

    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, rect.width, rect.height);

    // Grid lines
    const gridN = 4;
    this.ctx.strokeStyle = "#e9ecef";
    this.ctx.lineWidth = 1;
    for (let g = 0; g <= gridN; g++) {
      const gy = pt + (g / gridN) * ch;
      this.ctx.beginPath();
      this.ctx.moveTo(pl, gy);
      this.ctx.lineTo(pl + cw, gy);
      this.ctx.stroke();
    }

    // Filled area
    this.ctx.beginPath();
    this.ctx.moveTo(
      distToX(this.distanceData[0], this.layout),
      pt + ch,
    );
    for (let i = 0; i < this.altitudeData.length; i++) {
      this.ctx.lineTo(
        distToX(this.distanceData[i], this.layout),
        altToY(this.altitudeData[i], this.layout),
      );
    }
    this.ctx.lineTo(
      distToX(this.distanceData[this.distanceData.length - 1], this.layout),
      pt + ch,
    );
    this.ctx.closePath();

    const grad = this.ctx.createLinearGradient(0, pt, 0, pt + ch);
    grad.addColorStop(0, "rgba(230,57,70,0.35)");
    grad.addColorStop(1, "rgba(230,57,70,0.03)");
    this.ctx.fillStyle = grad;
    this.ctx.fill();

    // Elevation line
    this.ctx.beginPath();
    for (let i = 0; i < this.altitudeData.length; i++) {
      const px = distToX(this.distanceData[i], this.layout);
      const py = altToY(this.altitudeData[i], this.layout);
      if (i === 0) this.ctx.moveTo(px, py);
      else this.ctx.lineTo(px, py);
    }
    this.ctx.strokeStyle = "#e63946";
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    // Y-axis labels
    this.ctx.fillStyle = "#868e96";
    this.ctx.font = "11px -apple-system, BlinkMacSystemFont, sans-serif";
    this.ctx.textAlign = "right";
    this.ctx.textBaseline = "middle";
    for (let g = 0; g <= gridN; g++) {
      const altVal =
        this.layout.maxAlt -
        (g / gridN) * (this.layout.maxAlt - this.layout.minAlt);
      const gy = pt + (g / gridN) * ch;
      this.ctx.fillText(Math.round(altVal) + " m", pl - 8, gy);
    }

    // X-axis labels
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "top";
    const xN = Math.max(2, Math.min(6, Math.floor(cw / 80)));
    for (let g = 0; g <= xN; g++) {
      const dVal = (g / xN) * this.layout.maxDist;
      const gx = pl + (g / xN) * cw;
      this.ctx.fillText((dVal / 1000).toFixed(1) + " km", gx, pt + ch + 8);
    }

    // Highlight bar + dot
    if (
      hlIdx !== null &&
      hlIdx >= 0 &&
      hlIdx < this.altitudeData.length
    ) {
      const hx = distToX(this.distanceData[hlIdx], this.layout);
      const hy = altToY(this.altitudeData[hlIdx], this.layout);

      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.moveTo(hx, pt);
      this.ctx.lineTo(hx, pt + ch);
      this.ctx.strokeStyle = "rgba(26,26,46,0.45)";
      this.ctx.lineWidth = 1.5;
      this.ctx.setLineDash([5, 3]);
      this.ctx.stroke();
      this.ctx.restore();

      this.ctx.beginPath();
      this.ctx.arc(hx, hy, 5, 0, Math.PI * 2);
      this.ctx.fillStyle = "#e63946";
      this.ctx.fill();
      this.ctx.strokeStyle = "#fff";
      this.ctx.lineWidth = 2;
      this.ctx.stroke();
    }
  }

  private bindEvents(): void {
    this.canvas.addEventListener("mousemove", (e: MouseEvent) => {
      const rect = this.container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const { padLeft: pl, chartWidth: cw } = this.layout;

      if (x < pl || x > pl + cw) return;

      const idx = xToIndex(x, this.distanceData, this.layout);
      this.bus.emit("chart:hover", { index: idx });
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.bus.emit("chart:hoverEnd", undefined as void);
    });
  }
}
