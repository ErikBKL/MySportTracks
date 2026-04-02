// Shared interfaces for the application.

/** JSON response from GET /api/activities/:id/detail */
export interface ActivityDetail {
  name: string;
  polyline: string;
  streams: Streams;
}

/** Stream data arrays — all arrays share the same index. */
export interface Streams {
  latlng: [number, number][];
  altitude: number[];
  distance: number[];
  time: number[];
  heartrate?: number[];
  watts?: number[];
}

/** Payload sent with track hover events. */
export interface TrackHoverPayload {
  index: number;
}

/** Map of event names to their payload types. */
export interface AppEventMap {
  "map:hover": TrackHoverPayload;
  "map:hoverEnd": void;
  "chart:hover": TrackHoverPayload;
  "chart:hoverEnd": void;
}
