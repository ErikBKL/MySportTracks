package main

const mapPageHTML = `<!DOCTYPE html>
<html>
<head>
    <title>{{.ActivityName}} — Route Map</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
        #header {
            padding: 12px 20px;
            background: #1a1a2e;
            color: #fff;
            font-size: 18px;
            font-weight: 600;
        }
        #map { height: calc(100vh - 48px); width: 100%; }
    </style>
</head>
<body>
    <div id="header">{{.ActivityName}}</div>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
        // Decode a Google Encoded Polyline into an array of [lat, lng] pairs
        function decodePolyline(encoded) {
            const points = [];
            let index = 0, lat = 0, lng = 0;
            while (index < encoded.length) {
                let shift = 0, result = 0, byte;
                do {
                    byte = encoded.charCodeAt(index++) - 63;
                    result |= (byte & 0x1f) << shift;
                    shift += 5;
                } while (byte >= 0x20);
                lat += (result & 1) ? ~(result >> 1) : (result >> 1);

                shift = 0; result = 0;
                do {
                    byte = encoded.charCodeAt(index++) - 63;
                    result |= (byte & 0x1f) << shift;
                    shift += 5;
                } while (byte >= 0x20);
                lng += (result & 1) ? ~(result >> 1) : (result >> 1);

                points.push([lat / 1e5, lng / 1e5]);
            }
            return points;
        }

        const encoded = "{{.Polyline}}";
        const coords = decodePolyline(encoded);

        const map = L.map("map");

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
        }).addTo(map);

        const route = L.polyline(coords, {
            color: "#e63946",
            weight: 4,
            opacity: 0.9,
        }).addTo(map);

        // Add start and end markers
        if (coords.length > 0) {
            L.circleMarker(coords[0], {
                radius: 7, color: "#2d6a4f", fillColor: "#40916c", fillOpacity: 1, weight: 2,
            }).addTo(map).bindPopup("Start");

            L.circleMarker(coords[coords.length - 1], {
                radius: 7, color: "#9d0208", fillColor: "#d00000", fillOpacity: 1, weight: 2,
            }).addTo(map).bindPopup("Finish");
        }

        map.fitBounds(route.getBounds(), { padding: [30, 30] });
    </script>
</body>
</html>`
