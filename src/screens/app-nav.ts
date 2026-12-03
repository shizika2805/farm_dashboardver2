import { ChartNoAxesCombined, LayoutDashboard, Settings, Sprout, Video, type LucideIcon } from "lucide-react";
import type { Page } from "@/lib/types";

export const NAV: { id: Page; label: string; short: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "live", label: "Drone live view", short: "Camera", icon: Video },
  { id: "health", label: "Crop health", short: "Health", icon: Sprout },
  { id: "history", label: "History & predictions", short: "History", icon: ChartNoAxesCombined },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];
export const HEAD: Record<Page, [string, string]> = {
  dashboard: ["Dashboard", ""],
  live: ["Drone live view", "See your camera, take photos, and check plants as you fly."],
  health: ["Crop health", "How each crop is doing and what the risk levels mean."],
  history: ["History & predictions", "Past scans and the outlook for the next 7 days."],
  settings: ["Settings", "Your account, camera, and help."],
};
