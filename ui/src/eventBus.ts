/**
 * A lightweight, type-safe pub/sub event bus.
 *
 * @typeParam M - A mapping of event names to their payload types.
 *
 * Usage:
 *   const bus = new EventBus<AppEventMap>();
 *   bus.on("map:hover", (payload) => { ... });
 *   bus.emit("map:hover", { index: 42 });
 */
export class EventBus<M extends Record<string, unknown>> {
  private listeners = new Map<keyof M, Set<(payload: never) => void>>();

  /** Register a listener for a given event. */
  on<K extends keyof M>(event: K, fn: (payload: M[K]) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(fn as (payload: never) => void);
  }

  /** Remove a specific listener for a given event. */
  off<K extends keyof M>(event: K, fn: (payload: M[K]) => void): void {
    this.listeners.get(event)?.delete(fn as (payload: never) => void);
  }

  /** Emit an event, calling all registered listeners with the payload. */
  emit<K extends keyof M>(event: K, payload: M[K]): void {
    const fns = this.listeners.get(event);
    if (!fns) return;
    for (const fn of fns) {
      (fn as (payload: M[K]) => void)(payload);
    }
  }
}
