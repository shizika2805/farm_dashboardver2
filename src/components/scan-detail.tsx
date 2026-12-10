"use client";

import { useState } from "react";
import { Modal } from "@/components/ui";
import { cropName, STATUS_LABELS, type Scan } from "@/lib/types";
import { formatCoordinates } from "@/lib/coordinates";

export function ScanDetail({ scan, onClose, onViewLocation }: { scan: Scan; onClose: () => void; onViewLocation: (scan: Scan) => void }) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const healthy = scan.status === "healthy";
  const causes = healthy
    ? ["No visible problem was classified in this image.", "Symptoms may not yet be visible or may be outside the camera view.", "Lighting, image quality, and the model’s limits can affect the result."]
    : ["A plant pathogen is one possibility; the image alone cannot confirm it.", "Insect damage or another pest may cause similar symptoms.", "Water, weather, nutrient stress, or other non-infectious factors may look similar."];
  const actions = healthy
    ? ["Continue regular field scouting and check several plants.", "Keep monitoring water and growing conditions.", "Seek local advice if symptoms appear or the result seems inconsistent."]
    : ["Inspect several plants and both sides of leaves; document the symptoms.", "Check watering and field conditions, and avoid spreading material on tools between plants.", "Ask a local crop specialist or diagnostic laboratory to confirm the cause before treatment."];
  const hasLocation = typeof scan.latitude === "number" && Number.isFinite(scan.latitude) && Math.abs(scan.latitude) <= 90 && typeof scan.longitude === "number" && Number.isFinite(scan.longitude) && Math.abs(scan.longitude) <= 180;
  return <Modal title="Scan details" onClose={onClose} wide>
    <div className="scan-detail-layout">
      <div className="scan-detail-image">{scan.captureId ? imageUnavailable ? <div>Image unavailable. Reconnect to the farm server to view it.</div> : <img src={`/api/captures?id=${scan.captureId}`} alt={`${cropName(scan.crop)} scan evidence`} onError={() => setImageUnavailable(true)}/> : <div>No image was saved for this record.</div>}</div>
      <div className="scan-detail-info">
        <p className="scan-detail-date">{cropName(scan.crop)} · {new Date(scan.capturedAt).toLocaleString()}</p>
        <section><h3>Disease / finding</h3><p>{scan.disease || (healthy ? "No visible symptoms" : STATUS_LABELS[scan.status])}</p></section>
        <section><h3>Possible causes</h3><ul>{causes.map(item => <li key={item}>{item}</li>)}</ul></section>
        <section><h3>Confidence level</h3><p><strong>{Math.round(scan.confidence)}%</strong> model confidence</p><small>This score shows how strongly the model supports this finding. It is not a guarantee of correctness or a confirmed diagnosis.</small></section>
        <section><h3>Field tracker</h3><p>{hasLocation ? <button type="button" className="scan-location-link" onClick={() => onViewLocation(scan)} aria-label={`View scan location on field map: ${formatCoordinates(scan.latitude!, scan.longitude!)}`}>{formatCoordinates(scan.latitude!, scan.longitude!)} ↗</button> : "Location unavailable for this scan."}</p>{hasLocation && <small>Last reported coordinates; GPS fix time and accuracy are not verified.</small>}</section>
        <section><h3>Recommendations</h3><ul>{actions.map(item => <li key={item}>{item}</li>)}</ul><p className="scan-detail-muted">General guidance only; confirm the problem before applying treatment.</p></section>
        <section><h3>References</h3><ul className="scan-detail-references"><li><a href="https://ipm.ucanr.edu/PMG/GARDEN/PLANTS/DISEASES/leafspotdis.html" target="_blank" rel="noreferrer">UC IPM: Leaf spot diseases and look-alike symptoms</a></li><li><a href="https://extension.umn.edu/disease-management/phytophthora" target="_blank" rel="noreferrer">University of Minnesota Extension: field sanitation and diagnosis</a></li></ul><small>These sources support general scouting and sanitation; they do not confirm this image’s diagnosis.</small></section>
      </div>
    </div>
    <div className="modal-footer"><p>{scan.source === "demo" ? "Sample finding for the demo farm." : "Confirm findings in the field."}</p><button className="button button-primary" onClick={onClose}>Close</button></div>
  </Modal>;
}
