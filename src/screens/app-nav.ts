import { ChartNoAxesCombined, LayoutDashboard, Settings, Sprout, Video, type LucideIcon } from "lucide-react";
import type { Page } from "@/lib/types";

export const NAV: { id: Page; label: string; short: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "monitor", label: "Start Monitoring", short: "Monitor", icon: Video },
  { id: "health", label: "Crop health", short: "Health", icon: Sprout },
  { id: "history", label: "History & predictions", short: "History", icon: ChartNoAxesCombined },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];
export const HEAD: Record<Page, [string, string]> = {
  dashboard: ["Dashboard", ""],
  monitor: ["Start monitoring", "Prepare for a crop check."],
  live: ["Drone live view", "See your camera, take photos, and check plants as you fly."],
  health: ["Crop health", "Overall scan breakdown for each crop."],
  history: ["History & predictions", "Past scans and the outlook for the next 7 days."],
  settings: ["Settings", "Your account, camera, and help."],
};
