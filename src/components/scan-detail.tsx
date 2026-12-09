"use client";

import { useEffect, useRef } from "react";
import { Modal } from "@/components/ui";
import { cropName, STATUS_LABELS, type Scan } from "@/lib/types";
import { Map as MapIcon, Trash2 } from "lucide-react";

const causes = (healthy: boolean) =>
  healthy
    ? [
        "No visible problem was classified in this image.",
        "Symptoms may not yet be visible or may be outside the camera view.",
        "Lighting, image quality, and the model's limits can affect the result.",
      ]
    : [
        "A plant pathogen is one possibility; the image alone cannot confirm it.",
        "Insect damage or another pest may cause similar symptoms.",
        "Water, weather, nutrient stress, or other non-infectious factors may look similar.",
      ];

const actions = (healthy: boolean) =>
  healthy
    ? [
        "Continue regular field scouting and check several plants.",
        "Keep monitoring water and growing conditions.",
        "Seek local advice if symptoms appear or the result seems inconsistent.",
      ]
    : [
        "Inspect several plants and both sides of leaves; document the symptoms.",
        "Check watering and field conditions, and avoid spreading material on tools between plants.",
        "Ask a local crop specialist or diagnostic laboratory to confirm the cause before treatment.",
      ];

interface Props {
  scan: Scan;
  onClose: () => void;
  onLocateScan?: (scan: Scan) => void;
}

export function ScanDetail({ scan, onClose, onLocateScan }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const healthy = scan.status === "healthy";
  const hasLocation = scan.latitude != null && scan.longitude != null;

  useEffect(() => {
    if (!hasLocation || !mapRef.current) return;
    void import("leaflet").then(L => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = undefined;
      }
      const map = L.map(mapRef.current!, {
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      }).setView([scan.latitude!, scan.longitude!], 16);
      mapInstanceRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        detectRetina: true,
      }).addTo(map);
      L.marker([scan.latitude!, scan.longitude!]).addTo(map).bindPopup(cropName(scan.crop)).openPopup();
    });
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = undefined;
      }
    };
  }, [hasLocation, scan.latitude, scan.longitude]);

  return (
    <Modal title="Scan details" onClose={onClose} wide>
      <div className="scan-detail-layout">
        <div className="scan-detail-image">
          {scan.captureId ? (
            <img src={`/api/captures?id=${scan.captureId}`} alt={`${cropName(scan.crop)} scan evidence`} />
          ) : (
            <div>No image was saved for this record.</div>
          )}
        </div>
        <div className="scan-detail-info">
          <p className="scan-detail-date">
            {cropName(scan.crop)} · {new Date(scan.capturedAt).toLocaleString()}
          </p>
          <section>
            <h3>Health classification</h3>
            <span
              className="classification"
              style={{
                background: healthy ? "#368c60" : scan.status === "wilting" ? "#eab308" : scan.status === "pest" ? "#8b5cf6" : "#dc2626",
                color: "#fff",
                padding: "2px 8px",
                borderRadius: 4,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {STATUS_LABELS[scan.status]}
            </span>
          </section>
          <section>
            <h3>Possible causes</h3>
            <ul>{causes(healthy).map(item => <li key={item}>{item}</li>)}</ul>
          </section>
          <section>
            <h3>Confidence level</h3>
            <p>
              {Math.round(scan.confidence)}% <span className="scan-detail-muted">model score, not a confirmed diagnosis</span>
            </p>
          </section>
          <section>
            <h3>GPS location</h3>
            {hasLocation ? (
              <>
                <div ref={mapRef} className="scan-detail-map" style={{ height: 180, marginBottom: 8 }} />
                <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                  Latitude {scan.latitude!.toFixed(6)} · Longitude {scan.longitude!.toFixed(6)}
                </p>
                {scan.altitude != null && (
                  <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
                    Altitude {scan.altitude!.toFixed(1)} m
                  </p>
                )}
              </>
            ) : (
              <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>Location unavailable for this scan.</p>
            )}
          </section>
          <section>
            <h3>Recommendations</h3>
            <ul>{actions(healthy).map(item => <li key={item}>{item}</li>)}</ul>
            <p className="scan-detail-muted">General guidance only; confirm the problem before applying treatment.</p>
          </section>
          <section>
            <h3>References (RRL)</h3>
            <ul className="scan-detail-references">
              <li>
                University of California IPM Program. <em>Leaf spot diseases and look-alike symptoms.</em> UC IPM.{" "}
                <a href="https://ipm.ucanr.edu/PMG/GARDEN/PLANTS/DISEASES/leafspotdis.html" target="_blank" rel="noreferrer">
                  ipm.ucanr.edu
                </a>
              </li>
              <li>
                University of Minnesota Extension. <em>Field sanitation and diagnosis.</em> UMN Extension.{" "}
                <a href="https://extension.umn.edu/disease-management/phytophthora" target="_blank" rel="noreferrer">
                  extension.umn.edu
                </a>
              </li>
              <li>
                Philippine Rice Research Institute (PhilRice). <em>Rice pest and disease management guide.</em> PhilRice.{" "}
                <a href="https://philrice.gov.ph" target="_blank" rel="noreferrer">
                  philrice.gov.ph
                </a>
              </li>
            </ul>
            <small className="scan-detail-muted">
              These sources support general scouting and sanitation; they do not confirm this image's diagnosis.
            </small>
          </section>
        </div>
      </div>
      <div className="modal-footer">
        <p>{scan.source === "demo" ? "Sample finding for the demo farm." : "Confirm findings in the field."}</p>
        {hasLocation && onLocateScan && (
          <button
            type="button"
            className="button button-compact button-primary"
            onClick={() => onLocateScan(scan)}
          >
            <MapIcon size={14} /> View on Field Tracker
          </button>
        )}
        <button className="button button-primary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
