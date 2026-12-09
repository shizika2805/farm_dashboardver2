"use client";

import { useEffect, useState } from "react";
import { Map as MapIcon, Plus, Trash2, User, Crop, Leaf, Edit as EditIcon } from "lucide-react";
import type { FarmData } from "@/lib/types";
import type { DashboardLanguage } from "@/components/dashboard/dashboard-copy";
import { CROPS, STATUS_COLORS } from "@/lib/types";
import { FarmBoundaryMap } from "@/components/farm-boundary-map";
import type { BoundaryPoint } from "@/lib/farm-setup";

interface Field {
  id: string;
  farmId: string;
  name: string;
  cropType: string | null;
  boundary: [number, number][] | null;
  createdAt: string;
}

interface FarmWithFields {
  id: string;
  userId: string;
  name: string;
  location: string | null;
  boundary: [number, number][] | null;
  crops: string[] | null;
  createdAt: string;
  fields: Field[];
}

interface Props {
  data: FarmData;
  language: DashboardLanguage;
}

const FARM_LABELS: Record<DashboardLanguage, Record<string, string>> = {
  en: {
    myFarms: "My Farms",
    subtitle: "Register and manage your farms and fields.",
    addFarm: "Add Farm",
    editFarm: "Edit Farm",
    deleteFarm: "Delete Farm",
    confirmDeleteFarm: "Delete this farm? This cannot be undone if it has monitoring records.",
    addField: "Add Field",
    editField: "Edit Field",
    deleteField: "Delete Field",
    confirmDeleteField: "Delete this field?",
    farmName: "Farm name",
    location: "Location",
    crops: "Crops grown",
    boundary: "Farm boundary",
    fieldName: "Field name",
    cropType: "Crop type",
    viewOnMap: "View on map",
    noFarms: "No farms registered yet.",
    noFarmsDesc: "Add your first farm to start tracking crop observations.",
    noFields: "No fields added yet.",
    noFieldsDesc: "Add fields to organize monitoring areas within this farm.",
    selectForMonitoring: "Select for monitoring",
    selected: "Selected",
    save: "Save",
    cancel: "Cancel",
    saveChanges: "Save changes",
    hasMonitoringRecords: "This farm has monitoring records. Name and boundary cannot be changed.",
    cropTypes: "Select crop type",
    drawingBoundary: "Tap the map corners to draw the field boundary.",
  },
  fil: {
    myFarms: "Mga Sakahan Ko",
    subtitle: "Itala at pamahalaan ang iyong mga sakahan at bukirin.",
    addFarm: "Magdagdag ng Sakahan",
    editFarm: "Baguhin ang Sakahan",
    deleteFarm: "Burahin ang Sakahan",
    confirmDeleteFarm: "Burahin ang sakahang ito? Hindi na mababawi kung may mga rekord ng pagsusuri.",
    addField: "Magdagdag ng Bukirin",
    editField: "Baguhin ang Bukirin",
    deleteField: "Burahin ang Bukirin",
    confirmDeleteField: "Burahin ang bukiring ito?",
    farmName: "Pangalan ng Sakahan",
    location: "Lokasyon",
    crops: "Mga itinanim na palay",
    boundary: "Limitasyon ng sakahan",
    fieldName: "Pangalan ng bukirin",
    cropType: "Uri ng palay",
    viewOnMap: "Tingnan sa mapa",
    noFarms: "Wala pang itinala na sakahan.",
    noFarmsDesc: "Idagdag ang unang na iyong sakahan para simulan ang pagsusuri ng palay.",
    noFields: "Wala pang idagdag na bukirin.",
    noFieldsDesc: "Magdagdag ng mga bukirin para organisahin ang mga lugar ng pagsusuri sa loob ng sakahang ito.",
    selectForMonitoring: "Pumili para sa pagsusuri",
    selected: "Nai-selected",
    save: "I-save",
    cancel: "Kanselahin",
    saveChanges: "I-save ang mga pagbabago",
    hasMonitoringRecords: "May mga rekord ng pagsusuri ang sakahang ito. Hindi na maaaring baguhin ang pangalan at limitasyon.",
    cropTypes: "Pumili ng uri ng palay",
    drawingBoundary: "Tapin ang mga sulok ng mapa para itala ang limitasyon ng bukirin.",
  },
};

export function MyFarmsScreen({ data, language }: Props) {
  const t = FARM_LABELS[language];
  const [farms, setFarms] = useState<FarmWithFields[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [openAddFarm, setOpenAddFarm] = useState(false);
  const [openEditFarm, setOpenEditFarm] = useState<string | null>(null);
  const [openDeleteFarm, setOpenDeleteFarm] = useState<string | null>(null);
  const [openAddField, setOpenAddField] = useState<string | null>(null);
  const [openEditField, setOpenEditField] = useState<{ farmId: string; fieldId: string } | null>(null);
  const [openDeleteField, setOpenDeleteField] = useState<{ farmId: string; fieldId: string } | null>(null);
  const [openMap, setOpenMap] = useState<{ id: string; name: string; boundary: [number, number][] | null } | null>(null);

  const [farmName, setFarmName] = useState("");
  const [farmLocation, setFarmLocation] = useState("");
  const [farmCrops, setFarmCrops] = useState<string[]>([]);
  const [farmBoundary, setFarmBoundary] = useState<BoundaryPoint[]>([]);

  const [fieldName, setFieldName] = useState("");
  const [fieldCropType, setFieldCropType] = useState("");
  const [fieldBoundary, setFieldBoundary] = useState<BoundaryPoint[]>([]);

  useEffect(() => {
    loadFarms();
  }, []);

  async function loadFarms() {
    try {
      setLoading(true);
      const response = await fetch("/api/farms", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load farms.");
      const result = await response.json();
      const farmList = Array.isArray(result.farms) ? result.farms : [];
      const selectedId = result.selectedFarmId || null;

      const farmsWithFields = await Promise.all(
        farmList.map(async (farm: any) => {
          const fieldResponse = await fetch(`/api/fields?farmId=${farm.id}`, { cache: "no-store" });
          let fields: Field[] = [];
          if (fieldResponse.ok) {
            const fieldResult = await fieldResponse.json();
            fields = Array.isArray(fieldResult.fields) ? fieldResult.fields : [];
          }
          return {
            id: farm.id,
            userId: farm.userId,
            name: farm.name,
            location: farm.location || null,
            boundary: farm.boundary || null,
            crops: farm.crops || null,
            createdAt: farm.createdAt,
            fields,
          };
        })
      );

      setFarms(farmsWithFields);
      setSelectedFarmId(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load farms.");
    } finally {
      setLoading(false);
    }
  }

  const tCrop = (cropId: string) => CROPS.find(c => c.id === cropId)?.name || cropId;

  const farmHasScans = (farmId: string) => data.scans.some(s => s.farmId === farmId);

  const handleAddFarm = async () => {
    if (farmName.length < 3) return;
    try {
      const response = await fetch("/api/farms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ farmName, location: farmLocation, crops: farmCrops, boundary: farmBoundary }),
      });
      if (!response.ok) throw new Error("Could not save farm.");
      setOpenAddFarm(false);
      setFarmName("");
      setFarmLocation("");
      setFarmCrops([]);
      setFarmBoundary([]);
      await loadFarms();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save farm.");
    }
  };

  const handleDeleteFarm = async (farmId: string) => {
    try {
      const response = await fetch(`/api/farms?farmId=${farmId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete farm.");
      setOpenDeleteFarm(null);
      await loadFarms();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete farm.");
    }
  };

  const handleAddField = async (farmId: string) => {
    if (fieldName.length < 2) return;
    try {
      const response = await fetch("/api/fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ farmId, name: fieldName, cropType: fieldCropType || undefined, boundary: fieldBoundary.length > 0 ? fieldBoundary : undefined }),
      });
      if (!response.ok) throw new Error("Could not save field.");
      setOpenAddField(null);
      setFieldName("");
      setFieldCropType("");
      setFieldBoundary([]);
      await loadFarms();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save field.");
    }
  };

  const handleDeleteField = async (farmId: string, fieldId: string) => {
    try {
      const response = await fetch(`/api/fields?fieldId=${fieldId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete field.");
      setOpenDeleteField(null);
      await loadFarms();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete field.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, paddingBottom: 80 }}>
      <header className="page-head" style={{ padding: "16px 24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600, color: "var(--text)" }}>{t.myFarms}</h1>
            <p style={{ margin: 4, fontSize: 14, color: "var(--muted)" }}>{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpenAddFarm(true)}
            className="button button-primary"
            style={{ padding: "10px 16px", fontSize: 13 }}
          >
            <Plus size={14} /> {t.addFarm}
          </button>
        </div>
      </header>

      {error && <div className="error-banner" role="alert">{error}</div>}

      {loading ? (
        <div className="loading"><p>Loading farms…</p></div>
      ) : farms.length === 0 ? (
        <section className="panel" style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>
          <User size={48} style={{ opacity: 0.5, marginBottom: 12 }} />
          <p style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>{t.noFarms}</p>
          <p style={{ fontSize: 13 }}>{t.noFarmsDesc}</p>
          <button
            type="button"
            onClick={() => setOpenAddFarm(true)}
            className="button button-primary"
            style={{ marginTop: 12, padding: "10px 20px" }}
          >
            <Plus size={14} /> {t.addFarm}
          </button>
        </section>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {farms.map(farm => {
            const isSelected = selectedFarmId === farm.id;
            const hasScans = farmHasScans(farm.id);
            return (
              <section
                key={farm.id}
                className="panel"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  padding: "18px 20px",
                  border: isSelected ? `2px solid ${STATUS_COLORS.healthy}` : "1px solid var(--line)",
                  borderRadius: 12,
                  background: isSelected ? "var(--soft)" : "var(--bg)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Leaf size={18} />
                      <strong style={{ fontSize: 16, color: "var(--text)" }}>{farm.name}</strong>
                      {isSelected && (
                        <span
                          style={{
                            fontSize: 11,
                            background: STATUS_COLORS.healthy,
                            color: "#fff",
                            padding: "2px 6px",
                            borderRadius: 4,
                            fontWeight: 700,
                          }}
                        >
                          {t.selected}
                        </span>
                      )}
                    </div>
                    {farm.location && <span style={{ fontSize: 12, color: "var(--muted)" }}>{farm.location}</span>}
                    {farm.crops && farm.crops.length > 0 && (
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>
                        {farm.crops.map(c => tCrop(c)).join(", ")}
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => setOpenMap({ id: farm.id, name: farm.name, boundary: farm.boundary })}
                      disabled={!farm.boundary || farm.boundary.length === 0}
                      className="button button-compact button-primary"
                      style={{ padding: "6px 12px", fontSize: 12 }}
                    >
                      <MapIcon size={14} /> {t.viewOnMap}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFarmName(farm.name);
                        setFarmLocation(farm.location || "");
                        setFarmCrops(farm.crops || []);
                        setFarmBoundary(farm.boundary || []);
                        setOpenEditFarm(farm.id);
                      }}
                      disabled={hasScans}
                      className="button button-compact"
                      style={{
                        padding: "6px 12px",
                        fontSize: 12,
                        borderColor: hasScans ? "var(--muted)" : "var(--line)",
                        color: hasScans ? "var(--muted)" : "var(--text)",
                      }}
                    >
                      <EditIcon size={14} /> {t.editFarm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenDeleteFarm(farm.id)}
                      disabled={hasScans}
                      className="button button-compact"
                      style={{
                        padding: "6px 12px",
                        fontSize: 12,
                        borderColor: hasScans ? "var(--muted)" : "#dc2626",
                        color: hasScans ? "var(--muted)" : "#dc2626",
                      }}
                    >
                      <Trash2 size={14} /> {t.deleteFarm}
                    </button>
                  </div>
                </div>

                {/* Fields section */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--muted)" }}>
                      Fields ({farm.fields.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenAddField(farm.id)}
                      className="button button-compact"
                      style={{ padding: "4px 10px", fontSize: 11 }}
                    >
                      <Plus size={12} /> {t.addField}
                    </button>
                  </div>
                  {farm.fields.length === 0 ? (
                    <div
                      style={{
                        padding: 16,
                        textAlign: "center",
                        color: "var(--muted)",
                        fontSize: 12,
                        border: "1px dashed var(--line)",
                        borderRadius: 6,
                        background: "var(--surface)",
                      }}
                    >
                      {t.noFields}
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {farm.fields.map(field => (
                        <article
                          key={field.id}
                          className="panel"
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            padding: "12px 16px",
                            borderLeft: `3px solid ${field.cropType ? STATUS_COLORS.wilting : STATUS_COLORS.healthy}`,
                            background: "var(--bg)",
                            fontSize: 13,
                          }}
                        >
                          <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, minWidth: 200 }}>
                            <strong>{field.name}</strong>
                            <span style={{ fontSize: 11, color: "var(--muted)" }}>
                              {field.cropType ? field.cropType : t.cropTypes} · {field.boundary && field.boundary.length > 0 ? "Boundary set" : "No boundary"}
                            </span>
                          </div>
                          <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "wrap" }}>
                            <button
                              type="button"
                              onClick={() => setOpenMap({ id: field.id, name: field.name, boundary: field.boundary })}
                              disabled={!field.boundary || field.boundary.length === 0}
                              className="button button-compact button-primary"
                              style={{ padding: "4px 10px", fontSize: 11 }}
                            >
                              <MapIcon size={12} /> {t.viewOnMap}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFieldName(field.name);
                                setFieldCropType(field.cropType || "");
                                setFieldBoundary(field.boundary || []);
                                setOpenEditField({ farmId: farm.id, fieldId: field.id });
                              }}
                              className="button button-compact"
                              style={{ padding: "4px 10px", fontSize: 11, borderColor: "var(--line)", color: "var(--text)" }}
                            >
                              <EditIcon size={12} /> {t.editField}
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenDeleteField({ farmId: farm.id, fieldId: field.id })}
                              className="button button-compact"
                              style={{ padding: "4px 10px", fontSize: 11, borderColor: "#dc2626", color: "#dc2626" }}
                            >
                              <Trash2 size={12} /> {t.deleteField}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFarmId(farm.id);
                      window.location.href = "/?view=monitor";
                    }}
                    className="button button-primary"
                    style={{ padding: "8px 16px", fontSize: 13 }}
                  >
                    <Crop size={14} /> {t.selectForMonitoring}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Add Farm Modal */}
      {openAddFarm && (
        <section className="panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t.addFarm}</h2>
            <button type="button" onClick={() => setOpenAddFarm(false)} className="button button-compact">
              ✕
            </button>
          </div>
          <form onSubmit={e => { e.preventDefault(); handleAddFarm(); }}>
            <div className="form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.farmName}</span>
                <input
                  name="farmName"
                  value={farmName}
                  onChange={e => setFarmName(e.target.value)}
                  required
                  minLength={3}
                  maxLength={40}
                  style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}
                />
              </label>
              <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.location}</span>
                <input
                  name="location"
                  value={farmLocation}
                  onChange={e => setFarmLocation(e.target.value)}
                  minLength={2}
                  maxLength={200}
                  style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}
                />
              </label>
            </div>
            <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
              <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.crops}</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {CROPS.map(crop => (
                  <label key={crop.id} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={farmCrops.includes(crop.id)}
                      onChange={e =>
                        setFarmCrops(e.target.checked ? [...farmCrops, crop.id] : farmCrops.filter(c => c !== crop.id))
                    }
                    />
                    <span style={{ fontSize: 13 }}>
                      {crop.name} <small style={{ color: "var(--muted)" }}>{crop.local}</small>
                    </span>
                  </label>
                ))}
              </div>
            </label>
            <div className="setup-card" style={{ marginTop: 8, padding: 12, border: "1px solid var(--line)", borderRadius: 8, background: "var(--bg)" }}>
              <h3 style={{ marginBottom: 8, fontSize: 13, color: "var(--text)" }}>{t.boundary}</h3>
              <p style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>{t.drawingBoundary}</p>
              <FarmBoundaryMap points={farmBoundary} onChange={setFarmBoundary} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button type="button" onClick={() => setOpenAddFarm(false)} className="button button-compact">
                {t.cancel}
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={farmName.length < 3 || farmCrops.length === 0 || farmBoundary.length < 3}
              >
                {t.save}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Edit Farm Modal */}
      {openEditFarm && (
        <section className="panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t.editFarm}</h2>
            <button type="button" onClick={() => setOpenEditFarm(null)} className="button button-compact">
              ✕
            </button>
          </div>
          <p style={{ fontSize: 11, color: farmHasScans(openEditFarm!) ? "#dc2626" : "var(--muted)", marginBottom: 8 }}>
            {farmHasScans(openEditFarm!) ? t.hasMonitoringRecords : ""}
          </p>
          <form onSubmit={e => { e.preventDefault(); handleAddFarm(); }}>
            <div className="form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.farmName}</span>
                <input
                  name="farmName"
                  value={farmName}
                  onChange={e => setFarmName(e.target.value)}
                  required
                  minLength={3}
                  maxLength={40}
                  disabled={farmHasScans(openEditFarm!)}
                  style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: farmHasScans(openEditFarm!) ? "var(--surface)" : "var(--bg)" }}
                />
              </label>
              <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.location}</span>
                <input
                  name="location"
                  value={farmLocation}
                  onChange={e => setFarmLocation(e.target.value)}
                  minLength={2}
                  maxLength={200}
                  disabled={farmHasScans(openEditFarm!)}
                  style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: farmHasScans(openEditFarm!) ? "var(--surface)" : "var(--bg)" }}
                />
              </label>
            </div>
            <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
              <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.crops}</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {CROPS.map(crop => (
                  <label key={crop.id} style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={farmCrops.includes(crop.id)}
                      onChange={e =>
                        setFarmCrops(e.target.checked ? [...farmCrops, crop.id] : farmCrops.filter(c => c !== crop.id))
                      }
                      disabled={farmHasScans(openEditFarm!)}
                    />
                    <span style={{ fontSize: 13 }}>
                      {crop.name} <small style={{ color: "var(--muted)" }}>{crop.local}</small>
                    </span>
                  </label>
                ))}
              </div>
            </label>
            <div className="setup-card" style={{ marginTop: 8, padding: 12, border: "1px solid var(--line)", borderRadius: 8, background: farmHasScans(openEditFarm!) ? "var(--surface)" : "var(--bg)" }}>
              <h3 style={{ marginBottom: 8, fontSize: 13, color: "var(--text)" }}>{t.boundary}</h3>
              <p style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>{t.drawingBoundary}</p>
              <FarmBoundaryMap points={farmBoundary} onChange={setFarmBoundary} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button type="button" onClick={() => setOpenEditFarm(null)} className="button button-compact">
                {t.cancel}
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={farmName.length < 3 || farmCrops.length === 0 || farmBoundary.length < 3 || farmHasScans(openEditFarm!)}
              >
                {t.saveChanges}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Delete Farm Confirmation */}
      {openDeleteFarm && (
        <section className="panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface)" }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: "#dc2626" }}>{t.deleteFarm}</h2>
          <p style={{ fontSize: 13, color: "var(--text)" }}>{t.confirmDeleteFarm}</p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={() => setOpenDeleteFarm(null)} className="button button-compact">
              {t.cancel}
            </button>
            <button type="button" onClick={() => handleDeleteFarm(openDeleteFarm!)} className="button button-danger">
              {t.deleteFarm}
            </button>
          </div>
        </section>
      )}

      {/* Add Field Modal */}
      {openAddField && (
        <section className="panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t.addField}</h2>
            <button type="button" onClick={() => setOpenAddField(null)} className="button button-compact">
              ✕
            </button>
          </div>
          <form onSubmit={e => { e.preventDefault(); handleAddField(openAddField!); }}>
            <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.fieldName}</span>
              <input
                name="fieldName"
                value={fieldName}
                onChange={e => setFieldName(e.target.value)}
                required
                minLength={2}
                maxLength={40}
                style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}
              />
            </label>
            <label className="field" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
              <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 600 }}>{t.cropTypes}</span>
              <input
                name="cropType"
                value={fieldCropType}
                onChange={e => setFieldCropType(e.target.value)}
                placeholder="e.g. Ampalaya, Sili, Kamatis"
                style={{ padding: "8px 10px", border: "1px solid var(--line)", borderRadius: 6, fontSize: 13, background: "var(--bg)" }}
              />
            </label>
            <div className="setup-card" style={{ marginTop: 8, padding: 12, border: "1px solid var(--line)", borderRadius: 8, background: "var(--bg)" }}>
              <h3 style={{ marginBottom: 8, fontSize: 13, color: "var(--text)" }}>{t.boundary}</h3>
              <p style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>{t.drawingBoundary}</p>
              <FarmBoundaryMap points={fieldBoundary} onChange={setFieldBoundary} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button type="button" onClick={() => setOpenAddField(null)} className="button button-compact">
                {t.cancel}
              </button>
              <button type="submit" className="button button-primary" disabled={fieldName.length < 2}>
                {t.save}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Delete Field Confirmation */}
      {openDeleteField && (
        <section className="panel" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--surface)" }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: "#dc2626" }}>{t.deleteField}</h2>
          <p style={{ fontSize: 13, color: "var(--text)" }}>{t.confirmDeleteField}</p>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={() => setOpenDeleteField(null)} className="button button-compact">
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={() => handleDeleteField(openDeleteField!.farmId, openDeleteField!.fieldId)}
              className="button button-danger"
            >
              {t.deleteField}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
