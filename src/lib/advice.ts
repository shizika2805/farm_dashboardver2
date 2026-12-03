import { ADVICE } from "@/lib/analytics";
import type { HealthStatus, Scan } from "@/lib/types";

const GENERIC: Partial<Record<HealthStatus, { cause: string; recommendation: string }>> = {
  disease: { cause: "Leaf spots, mildew, and blight spread faster in warm, humid weather or when leaves stay wet.", recommendation: "Remove badly affected leaves, give plants more air, and water at the soil. Ask a local agronomist to confirm before treating." },
  pest: { cause: "Insects that chew or suck sap leave holes, curled leaves, or sticky residue.", recommendation: "Check both sides of the leaves and remove pests by hand where you can. Use approved pest control only after confirming the pest." },
  wilting: ADVICE["Water stress"],
};
export function adviceFor(scan: Scan) {
  return ADVICE[scan.disease || ""] || GENERIC[scan.status] || { cause: "No visible signs of stress in this scan.", recommendation: "Keep up your regular field checks." };
}
