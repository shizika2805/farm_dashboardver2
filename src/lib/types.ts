export type Crop = "bitter-gourd" | "chili" | "tomato";
export type CropFilter = Crop | "all";
export type HealthStatus = "healthy" | "wilting" | "disease" | "pest" | "unknown";
export type Page = "dashboard" | "monitor" | "tracker" | "live" | "health" | "history" | "follow-ups" | "farms" | "settings";
export interface Detection {
  crop: Crop | "unknown";
  status: HealthStatus;
  confidence: number;
  disease?: string;
  reason?: string;
  box: [number, number, number, number];
}
export interface Scan {
  id: string;
  captureId: string | null;
  farmId: string | null;
  crop: Crop | "unknown";
  status: HealthStatus;
  count: number;
  confidence: number;
  disease: string | null;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  source: string;
  capturedAt: string;
}
export interface FarmUser { id: string; farmId: string; username: string; farmName: string; fullName: string; email: string | null; isDemo: boolean; setupComplete?: boolean; farmLocation?: string | null; farmBoundary?: [number, number][] | null; farmCrops?: string[] | null }
export interface FarmSettings { streamUrl: string; confidence: number; selectedCrop: CropFilter; notifications: boolean; hasDeviceToken: boolean }
export interface Capture { id: string; type: "capture" | "recording"; isDemo: boolean; createdAt: string }
export interface PredictionSnapshot { id: string; crop: Crop; issueDate: string; targetDate: string; risk: number; sampleDays: number; modelVersion: string; generatedAt: string }
export interface Telemetry { battery: number | null; latitude: number | null; longitude: number | null; altitude: number | null; speed: number | null; detections: Detection[]; updatedAt: string }
export interface FarmData { user: FarmUser; settings: FarmSettings; scans: Scan[]; captures: Capture[]; predictions: PredictionSnapshot[]; telemetry: Telemetry | null; modelConnected: boolean }
export const CROPS: { id: Crop; name: string; local: string; color: string }[] = [
  { id: "bitter-gourd", name: "Bitter gourd", local: "Ampalaya", color: "#29875c" },
  { id: "chili", name: "Chili", local: "Sili", color: "#e8ad55" },
  { id: "tomato", name: "Tomato", local: "Kamatis", color: "#9b8bc5" },
];
export const STATUS_COLORS: Record<HealthStatus, string> = { healthy: "#368c60", wilting: "#eab308", disease: "#dc2626", pest: "#8b5cf6", unknown: "#8894a3" };
export const STATUS_LABELS: Record<HealthStatus, string> = { healthy: "Healthy", wilting: "Wilting", disease: "Disease", pest: "Pest", unknown: "Unknown" };
export function cropName(crop: string) { return CROPS.find(c => c.id === crop)?.name || "Unknown"; }
