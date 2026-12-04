// Colors and line styles for the offline (local) map.
// Only the layers listed here are drawn.
export const offlineTileStyles = {
  transportation: (
    properties: Record<string, unknown>,
    zoom: number
  ) => {
    const roadClass = String(properties.class ?? "");

    const majorRoad = [
      "motorway",
      "trunk",
      "primary",
      "secondary",
    ].includes(roadClass);

    return {
      color: majorRoad ? "#d58c58" : "#f7f5ee",
      weight: majorRoad
        ? Math.max(2, zoom / 5)
        : Math.max(1, zoom / 8),
      opacity: 1,
      lineCap: "round",
      lineJoin: "round",
    };
  },

  water: {
    fill: true,
    fillColor: "#b8d9e8",
    fillOpacity: 1,
    color: "#b8d9e8",
    weight: 0.7,
  },

  waterway: {
    color: "#84b9d4",
    weight: 1.2,
    opacity: 0.95,
  },

  building: {
    fill: true,
    fillColor: "#e1d8c9",
    fillOpacity: 0.85,
    color: "#c8bdad",
    weight: 0.5,
  },

  poi: {
    radius: 2,
    fill: true,
    fillColor: "#988f80",
    fillOpacity: 0.75,
    color: "#988f80",
    weight: 0.5,
  },

  // These are name/label layers. VectorGrid does not
  // draw ordinary text labels as map typography.
  place: [],
  transportation_name: [],
};