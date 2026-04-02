import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchActivityDetail } from "./api";
import type { ActivityDetail } from "./types";

const VALID_RESPONSE: ActivityDetail = {
  name: "Morning Run",
  polyline: "_p~iF~ps|U",
  streams: {
    latlng: [[38.5, -120.2]],
    altitude: [100],
    distance: [0],
    time: [0],
  },
};

describe("fetchActivityDetail", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns a correctly shaped ActivityDetail on success", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(VALID_RESPONSE),
    });

    const result = await fetchActivityDetail("123");

    expect(result).toEqual(VALID_RESPONSE);
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/activities/123/detail");
  });

  it("throws on a non-200 response", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
    });

    await expect(fetchActivityDetail("999")).rejects.toThrow(
      "Failed to fetch activity detail: 404 Not Found",
    );
  });

  it("throws on a network error", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network failure"));

    await expect(fetchActivityDetail("123")).rejects.toThrow("Network failure");
  });
});
