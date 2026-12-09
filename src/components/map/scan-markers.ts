import type { LayerGroup } from "leaflet";
import type { Scan } from "@/lib/types";
import { STATUS_COLORS, cropName } from "@/lib/types";
import type { LeafletModule } from "./load-leaflet";

// Draws the farmer's scan route and the disease/pest markers.
export function drawScanMarkers(
  L: LeafletModule,
  layer: LayerGroup,
  scans: Scan[]
) {
  layer.clearLayers();

  const located = scans
    .filter((s) => s.latitude !== null && s.longitude !== null)
    .slice(0, 90)
    .reverse();

  const points = located.map(
    (s) => [s.latitude!, s.longitude!] as [number, number]
  );

  if (points.length) {
    L.polyline(points, {
      color: "#37855e",
      weight: 3,
      opacity: 0.7,
      dashArray: "6, 6",
    }).addTo(layer);
  }

  const grouped = new Map<string, Scan[]>();

  located
    .filter((s) => s.status === "disease" || s.status === "pest")
    .forEach((s) => {
      const key =
        `${s.latitude?.toFixed(4)},` +
        `${s.longitude?.toFixed(4)}`;

      grouped.set(key, [...(grouped.get(key) || []), s]);
    });

  Array.from(grouped.values())
    .slice(0, 12)
    .forEach((rows) => {
      const s = rows[0];

      const marker = L.circleMarker([s.latitude!, s.longitude!], {
        radius: 7 + Math.min(5, rows.length),
        fillColor: s.status === "disease" ? STATUS_COLORS.disease : STATUS_COLORS.pest,
        color: "white",
        weight: 3,
        fillOpacity: 0.95,
      });

      const popup = document.createElement("div");
      const title = document.createElement("strong");

      title.textContent = `${cropName(s.crop)} · ${s.status}`;

      const text = document.createElement("p");
      text.textContent =
        `${rows.reduce((sum, row) => sum + row.count, 0)} ` +
        "observations at this location";

      popup.append(title, text);
      marker.bindPopup(popup).addTo(layer);
    });
}