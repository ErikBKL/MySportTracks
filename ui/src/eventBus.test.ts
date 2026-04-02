import { describe, it, expect, vi } from "vitest";
import { EventBus } from "./eventBus";
import type { AppEventMap } from "./types";

describe("EventBus", () => {
  it("calls a registered listener when the event is emitted", () => {
    const bus = new EventBus<AppEventMap>();
    const listener = vi.fn();

    bus.on("map:hover", listener);
    bus.emit("map:hover", { index: 5 });

    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({ index: 5 });
  });

  it("calls multiple listeners registered on the same event", () => {
    const bus = new EventBus<AppEventMap>();
    const listenerA = vi.fn();
    const listenerB = vi.fn();

    bus.on("map:hover", listenerA);
    bus.on("map:hover", listenerB);
    bus.emit("map:hover", { index: 3 });

    expect(listenerA).toHaveBeenCalledOnce();
    expect(listenerB).toHaveBeenCalledOnce();
  });

  it("removes a specific listener with off()", () => {
    const bus = new EventBus<AppEventMap>();
    const listener = vi.fn();

    bus.on("map:hover", listener);
    bus.off("map:hover", listener);
    bus.emit("map:hover", { index: 0 });

    expect(listener).not.toHaveBeenCalled();
  });

  it("does not throw when emitting an event with no listeners", () => {
    const bus = new EventBus<AppEventMap>();

    expect(() => bus.emit("map:hover", { index: 1 })).not.toThrow();
  });

  it("handles void-payload events correctly", () => {
    const bus = new EventBus<AppEventMap>();
    const listener = vi.fn();

    bus.on("map:hoverEnd", listener);
    bus.emit("map:hoverEnd", undefined as void);

    expect(listener).toHaveBeenCalledOnce();
  });

  it("does not call listeners for a different event", () => {
    const bus = new EventBus<AppEventMap>();
    const hoverListener = vi.fn();
    const endListener = vi.fn();

    bus.on("map:hover", hoverListener);
    bus.on("map:hoverEnd", endListener);
    bus.emit("map:hover", { index: 2 });

    expect(hoverListener).toHaveBeenCalledOnce();
    expect(endListener).not.toHaveBeenCalled();
  });

  it("off() only removes the specified listener, not others", () => {
    const bus = new EventBus<AppEventMap>();
    const listenerA = vi.fn();
    const listenerB = vi.fn();

    bus.on("chart:hover", listenerA);
    bus.on("chart:hover", listenerB);
    bus.off("chart:hover", listenerA);
    bus.emit("chart:hover", { index: 7 });

    expect(listenerA).not.toHaveBeenCalled();
    expect(listenerB).toHaveBeenCalledOnce();
  });
});
