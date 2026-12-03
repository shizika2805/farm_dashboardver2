import { CROPS, type Detection } from "./types";
// The live view shows a real camera, so the demo never ships made-up bounding boxes.
export const DEMO_BOXES: Detection[] = [];
export function demoScans(userId: string) {
  const rows = [];
  for (let ago = 89; ago >= 0; ago--) {
    for (let ci = 0; ci < CROPS.length; ci++) {
      const crop = CROPS[ci].id;
      const total = [53, 61, 64][ci];
      const wave = Math.sin(ago / 3.2 + ci * 1.3) * 3;
      const health = [91, 82, 87][ci] + wave + ago * (ci === 1 ? 0.08 : -0.03);
      const healthy = Math.round(total * health / 100);
      const remaining = total - healthy;
      const disease = Math.max(1, Math.round(remaining * 0.45));
      const wilting = Math.max(1, Math.round(remaining * 0.32));
      const pest = Math.max(0, remaining - disease - wilting);
      for (const [status, count] of Object.entries({ healthy, wilting, disease, pest })) {
        const capturedAt = new Date(Date.now() - ago * 86400000 - (ci * 3 + 1) * 60000);
        rows.push({ userId, crop, status, count, confidence: 89 + (ago + ci) % 10, disease: status === "disease" ? ["Downy mildew", "Leaf curl", "Early blight"][ci] : status === "pest" ? "Aphid activity" : status === "wilting" ? "Water stress" : null, latitude: 14.1674 + ci * 0.0006 + (ago % 5) * 0.00012, longitude: 121.2434 + ci * 0.0004 + (ago % 7) * 0.00012, source: "demo", capturedAt });
      }
    }
  }
  return rows;
}
