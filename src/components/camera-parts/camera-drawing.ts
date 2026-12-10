import { STATUS_COLORS, STATUS_LABELS, cropName, type Detection } from "@/lib/types";
import type { FrameSource } from "./camera-types";

// Draws the detection boxes on a picture or video frame.
export function paint(ctx: CanvasRenderingContext2D, w: number, h: number, detections: Detection[]) {
  const size = Math.max(12, Math.round(w / 60));
  ctx.font = `600 ${size}px sans-serif`;
  for (const d of detections) {
    // Only draw localized damage/disease detections as region boxes.
    // Whole-leaf classes remain available to the health/history system.
    const labelName = (d.disease || "").toLowerCase();

    // Show both whole-leaf detections and localized damage detections.
    // Keep the confidence check to reduce uncertain detections.
    if (d.confidence < 45) continue;

    const knownLeafOrDamage =
      /healthy|diseased|wilting|pest-damaged|disease spot|insect bite|chewed|early blight|late blight|leaf miner|leaf mold|mosaic virus|septoria|spider mites|yellow leaf curl virus/.test(labelName);

    if (!knownLeafOrDamage) continue;

    const [x, y, bw, bh] = d.box;
    const color = STATUS_COLORS[d.status];
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, w / 400);
    ctx.strokeRect(x * w, y * h, bw * w, bh * h);
    const health = d.disease
      ? `${STATUS_LABELS[d.status]}: ${d.disease}`
      : STATUS_LABELS[d.status];
    const label = `${d.crop === "unknown" ? "Crop unverified" : cropName(d.crop)} · ${health} ${Math.round(d.confidence)}%`;
    const top = Math.max(0, y * h - size - 10);
    ctx.fillStyle = color;
    ctx.fillRect(x * w, top, ctx.measureText(label).width + 12, size + 10);
    ctx.fillStyle = "#fff";
    ctx.fillText(label, x * w + 6, top + size + 2);
  }
}

// Takes a picture of the current camera view.
export function takeSnapshot(source: FrameSource | null, maxWidth: number, withBoxes: boolean, detections: Detection[]) {
  if (!source) throw new Error("The camera is not ready yet.");
  const scale = Math.min(1, maxWidth / source.w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(source.w * scale);
  canvas.height = Math.round(source.h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot capture pictures.");
  ctx.drawImage(source.el, 0, 0, canvas.width, canvas.height);
  if (withBoxes) paint(ctx, canvas.width, canvas.height, detections);
  return canvas.toDataURL("image/jpeg", 0.86);
}