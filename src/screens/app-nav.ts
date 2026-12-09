import { Bell, ChartNoAxesCombined, Clock, LayoutDashboard, Map, MapPin, Settings, Sprout, Video, type LucideIcon } from "lucide-react";
import type { Page } from "@/lib/types";

export const NAV: { id: Page; label: string; short: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { id: "monitor", label: "Start Monitoring", short: "Monitor", icon: Video },
  { id: "tracker", label: "Field Tracker", short: "Tracker", icon: MapPin },
  { id: "health", label: "Crop health", short: "Health", icon: Sprout },
  { id: "history", label: "Monitoring History", short: "History", icon: ChartNoAxesCombined },
  { id: "follow-ups", label: "Reminder", short: "Reminder", icon: Clock },
  { id: "farms", label: "My Farms", short: "Farms", icon: Map },
  { id: "settings", label: "Settings", short: "Settings", icon: Settings },
];
export const HEAD: Record<Page, [string, string]> = {
  dashboard: ["Dashboard", ""],
  monitor: ["Start monitoring", "Prepare for a crop check."],
  tracker: ["Field Tracker", "Recorded GPS locations of crop observations."],
  live: ["Drone live view", "See your camera, take photos, and check plants as you fly."],
  health: ["Crop health", "How each crop is doing, in plain terms."],
  history: ["Monitoring History", "Past crop scans and monitoring records."],
  "follow-ups": ["Reminder", "Track and schedule follow-up visits for areas needing re-check."],
  settings: ["Settings", "Your account, password security, and help."],
  farms: ["My Farms", "Register and manage your farms and fields."],
};
