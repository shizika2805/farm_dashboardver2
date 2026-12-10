import { ChartNoAxesCombined, LayoutDashboard, MapPinned, Settings, Sprout, Video, type LucideIcon } from "lucide-react";
import type { Page } from "@/lib/types";

export const NAV: { id: Page; label: string; short: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "monitor", label: "Start Monitoring", short: "Monitor", icon: Video },
  { id: "field-map", label: "Track Field", short: "Track", icon: MapPinned },
  { id: "health", label: "Crop Health", short: "Health", icon: Sprout },
  { id: "history", label: "Monitoring History", short: "History", icon: ChartNoAxesCombined },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];
export const HEAD: Record<Page, [string, string]> = {
  dashboard: ["Dashboard", ""],
  monitor: ["Start Monitoring", "Prepare for a crop check."],
  live: ["Drone Live View", "See your camera, take photos, and check plants as you fly."],
  health: ["Crop Health", "Overall scan breakdown for each crop."],
  history: ["Monitoring History", "Review past scans and saved captures."],
  "field-map": ["Track Field", "View your field map and recorded scan locations."],
  settings: ["Settings", "Your account, camera, and help."],
};
