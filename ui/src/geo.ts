/**
 * Decode a Google Encoded Polyline into an array of [lat, lng] pairs.
 *
 * See: https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */
export function decodePolyline(encoded: string): [number, number][] {
  const points: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push([lat / 1e5, lng / 1e5]);
  }

  return points;
}

/**
 * Find the index of the nearest point in latlngData to the given (lat, lng).
 * Uses squared Euclidean distance (sufficient for nearest-neighbour on small scales).
 */
export function nearestIndex(
  lat: number,
  lng: number,
  latlngData: [number, number][],
): number {
  let best = 0;
  let bestD = Infinity;

  for (let i = 0; i < latlngData.length; i++) {
    const dlat = lat - latlngData[i][0];
    const dlng = lng - latlngData[i][1];
    const d = dlat * dlat + dlng * dlng;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }

  return best;
}
