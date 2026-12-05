// Small helpers for the camera: error messages and saved choices.

export function errorName(error: unknown) {
  return error && typeof error === "object" && "name" in error ? String((error as { name: unknown }).name) : "";
}

export function explain(error: unknown, fallback: string) {
  if (errorName(error) === "SecurityError") return "This stream does not allow saving pictures. Turn on CORS for this site on the Raspberry Pi stream.";
  return error instanceof Error && error.message ? error.message : fallback;
}

export function uncertaintyLabel(reason?: string) {
  if (reason === "no_leaf") return "No clear leaf detected";
  if (reason === "crop_not_clear") return "Crop not clear";
  if (reason === "ambiguous_class") return "Similar class scores";
  if (reason === "low_confidence") return "Low confidence";
  return "Needs review";
}

export function remember(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* storage can be unavailable in private mode */ }
}

export function recall(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}