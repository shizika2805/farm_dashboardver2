import type { LayerGroup } from "leaflet";
import type { LeafletModule } from "./load-leaflet";

// Draws the drone icon on the map at the given GPS position.
export function drawDroneMarker(
  L: LeafletModule,
  layer: LayerGroup,
  position: [number, number],
  updatedAt: string | number | Date | null | undefined
) {
  const marker = L.marker(position, {
    icon: L.divIcon({
      className: "drone-map-marker",
      html:
        '<span><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6">' +
        '<circle cx="6" cy="6" r="3"/>' +
        '<circle cx="18" cy="6" r="3"/>' +
        '<circle cx="6" cy="18" r="3"/>' +
        '<circle cx="18" cy="18" r="3"/>' +
        '<path d="m8 8 8 8M8 16l8-8"/>' +
        '<rect x="9" y="9" width="6" height="6" rx="2" fill="white"/>' +
        "</svg></span>",
      iconSize: [42, 42],
      iconAnchor: [21, 21],
    }),
  });

  const updated = updatedAt
    ? new Date(updatedAt).toLocaleTimeString()
    : "Unknown";

  marker
    .bindPopup(`Drone GPS location · Last update: ${updated}`)
    .addTo(layer);
}