import { CROPS } from "./types";

export type BoundaryPoint = [number, number];
export type FarmSetup = { farmName: string; location: string; crops: string[]; boundary: BoundaryPoint[] };

// Validate on the server as well as the screen; the map stores latitude, longitude pairs.
export function validateFarmSetup(value: unknown): { data?: FarmSetup; error?: string } {
  if (!value || typeof value !== "object") return { error: "Enter your farm details." };
  const body = value as Record<string, unknown>;
  const farmName = typeof body.farmName === "string" ? body.farmName.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  if (farmName.length < 3 || farmName.length > 40) return { error: "Enter a farm name (3–40 characters)." };
  if (location.length < 2 || location.length > 200) return { error: "Enter your farm location (2–200 characters)." };
  const allowed = new Set(CROPS.map(crop => crop.id as string));
  if (!Array.isArray(body.crops) || body.crops.length < 1 || body.crops.length > allowed.size || body.crops.some(crop => typeof crop !== "string" || !allowed.has(crop)) || new Set(body.crops).size !== body.crops.length) return { error: "Choose at least one crop." };
  if (!Array.isArray(body.boundary) || body.boundary.length < 3 || body.boundary.length > 100 || body.boundary.some(point => !Array.isArray(point) || point.length !== 2 || point.some(n => typeof n !== "number" || !Number.isFinite(n)) || Math.abs(point[0]) > 90 || Math.abs(point[1]) > 180)) return { error: "Add at least three points to draw your farm boundary." };
  const boundary = body.boundary as BoundaryPoint[];
  if (new Set(boundary.map(point => point.join(","))).size !== boundary.length) return { error: "Each boundary point must be different." };
  const [lat0, lng0] = boundary[0];
  const area = boundary.reduce((sum, [lat, lng], i) => {
    const [nextLat, nextLng] = boundary[(i + 1) % boundary.length];
    return sum + (lat - lat0) * (nextLng - lng0) - (nextLat - lat0) * (lng - lng0);
  }, 0);
  if (Math.abs(area) < 1e-12) return { error: "Draw a boundary that encloses your farm." };
  return { data: { farmName, location, crops: body.crops as string[], boundary } };
}
