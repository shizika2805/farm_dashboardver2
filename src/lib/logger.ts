type Level = "info" | "warn" | "error";
type Value = string | number | boolean | null;

/** Emit structured diagnostics; callers must never pass secrets, image data or credentials. */
export function logDiagnostic(level: Level, component: string, event: string, details: Record<string, Value> = {}) {
  const record = { time: new Date().toISOString(), level, component, event, ...details };
  const line = JSON.stringify(record);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}
