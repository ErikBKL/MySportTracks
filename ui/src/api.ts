import type { ActivityDetail } from "./types";

/**
 * Fetch the combined activity detail + streams data from the backend.
 */
export async function fetchActivityDetail(
  id: string,
): Promise<ActivityDetail> {
  const resp = await fetch(`/api/activities/${id}/detail`);

  if (!resp.ok) {
    throw new Error(
      `Failed to fetch activity detail: ${resp.status} ${resp.statusText}`,
    );
  }

  return resp.json() as Promise<ActivityDetail>;
}
