"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as LeafletMap,
  LayerGroup,
  GridLayer,
  TileLayer,
} from "leaflet";
import {
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
} from "lucide-react";
import type { FarmData, Scan } from "@/lib/types";
import { cropName } from "@/lib/types";

type BaseMapMode =
  | "checking"
  | "online"
  | "offline"
  | "unavailable";

export function FarmMap({
  data,
  scans,
}: {
  data: FarmData;
  scans: Scan[];
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapCardRef = useRef<HTMLElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const scanLayerRef = useRef<LayerGroup | null>(null);
  const droneLayerRef = useRef<LayerGroup | null>(null);
  const centeredRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [baseMapMode, setBaseMapMode] =
    useState<BaseMapMode>("checking");

  // The Raspberry Pi GPS is the location source.
  // This fallback is inside the Rodriguez offline-map coverage.
  const hasDroneGps =
    data.telemetry?.latitude != null &&
    data.telemetry?.longitude != null;

  const latitude = hasDroneGps
    ? data.telemetry!.latitude!
    : 14.7408;

  const longitude = hasDroneGps
    ? data.telemetry!.longitude!
    : 121.1460;

  // Initialize Leaflet and both online/offline map layers.
  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;
    let onlineLayer: TileLayer | null = null;
    let offlineLayer: GridLayer | null = null;

    let retryInterval: number | undefined;
    let onlineTimeout: number | undefined;
    let resizeTimeout: number | undefined;

    let attemptId = 0;
    let attemptLoads = 0;
    let attemptErrors = 0;
    let usingOffline = true;

    function clearOnlineTimeout() {
      if (onlineTimeout !== undefined) {
        window.clearTimeout(onlineTimeout);
        onlineTimeout = undefined;
      }
    }

    function showOffline() {
      if (disposed || !map) return;

      usingOffline = true;

      if (onlineLayer && map.hasLayer(onlineLayer)) {
        map.removeLayer(onlineLayer);
      }

      if (offlineLayer && !map.hasLayer(offlineLayer)) {
        offlineLayer.addTo(map!);
      }

      setBaseMapMode(
        offlineLayer ? "offline" : "unavailable"
      );
    }

    function showOnline() {
      if (disposed || !map || !onlineLayer) return;

      usingOffline = false;

      if (offlineLayer && map.hasLayer(offlineLayer)) {
        map.removeLayer(offlineLayer);
      }

      if (!map.hasLayer(onlineLayer)) {
        onlineLayer.addTo(map!);
      }

      setBaseMapMode("online");
    }

    function attemptOnline() {
      if (disposed || !map || !onlineLayer) return;

      if (!navigator.onLine) {
        showOffline();
        return;
      }

      attemptId += 1;
      const currentAttempt = attemptId;

      attemptLoads = 0;
      attemptErrors = 0;

      clearOnlineTimeout();
      setBaseMapMode("checking");

      // Online tiles are placed above the local fallback.
      if (!map.hasLayer(onlineLayer)) {
        onlineLayer.addTo(map!);
      }

      // If the internet is unavailable, return to local tiles.
      onlineTimeout = window.setTimeout(() => {
        if (disposed || currentAttempt !== attemptId) return;

        if (attemptLoads > 0 && attemptErrors === 0) {
          showOnline();
        } else {
          showOffline();
        }
      }, 10000);
    }

    function handleBrowserOffline() {
      attemptId += 1;
      clearOnlineTimeout();
      showOffline();
    }

    function handleBrowserOnline() {
      if (usingOffline) {
        attemptOnline();
      }
    }

    async function initializeMap() {
      try {
        const leafletModule = await import("leaflet");

        // Keep the original Leaflet module type for map operations.
        // Give the browser plugin a mutable copy to extend.
        type PluginLeaflet = typeof leafletModule & {
          vectorGrid?: {
            protobuf: (
              url: string,
              options: Record<string, unknown>
            ) => GridLayer;
          };
          canvas: typeof leafletModule.canvas & {
            tile: unknown;
          };
        };

        const pluginL = Object.assign(
          {},
          leafletModule
        ) as PluginLeaflet;

        const browserWindow = window as Window & {
          L?: PluginLeaflet;
        };

        browserWindow.L = pluginL;

        // Load the bundled VectorGrid browser plugin.
        if (!pluginL.vectorGrid?.protobuf) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");

            script.src = "/vendor/Leaflet.VectorGrid.bundled.js";
            script.async = true;

            script.onload = () => resolve();
            script.onerror = () =>
              reject(
                new Error("Unable to load Leaflet.VectorGrid.")
              );

            document.head.appendChild(script);
          });
        }

        if (disposed || !container.current) return;

        if (
          !pluginL.vectorGrid?.protobuf ||
          !pluginL.canvas?.tile
        ) {
          throw new Error(
            "Leaflet.VectorGrid failed to register."
          );
        }

        const L = leafletModule;
        const vectorL = pluginL;

        map = L.map(container.current, {
          zoomControl: true,
          scrollWheelZoom: false,
          minZoom: 4,
          maxZoom: 19,
        }).setView([latitude, longitude], 17);

        map!.getContainer().style.backgroundColor = "#eef1ec";

        // Local Rodriguez vector tiles.
        // The generated MBTiles data has a maximum native zoom of 15.
        offlineLayer =
          vectorL.vectorGrid!.protobuf(
            "/api/offline-tiles/{z}/{x}/{y}",
            {
              rendererFactory: vectorL.canvas.tile,
              attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
              minZoom: 4,
              maxNativeZoom: 15,
              maxZoom: 19,
              keepBuffer: 2,
              updateWhenIdle: true,
              vectorTileLayerStyles: {
                transportation: (
                  properties: Record<string, unknown>,
                  zoom: number
                ) => {
                  const roadClass = String(
                    properties.class ?? ""
                  );

                  const majorRoad = [
                    "motorway",
                    "trunk",
                    "primary",
                    "secondary",
                  ].includes(roadClass);

                  return {
                    color: majorRoad
                      ? "#d58c58"
                      : "#f7f5ee",
                    weight: majorRoad
                      ? Math.max(2, zoom / 5)
                      : Math.max(1, zoom / 8),
                    opacity: 1,
                    lineCap: "round",
                    lineJoin: "round",
                  };
                },

                water: {
                  fill: true,
                  fillColor: "#b8d9e8",
                  fillOpacity: 1,
                  color: "#b8d9e8",
                  weight: 0.7,
                },

                waterway: {
                  color: "#84b9d4",
                  weight: 1.2,
                  opacity: 0.95,
                },

                building: {
                  fill: true,
                  fillColor: "#e1d8c9",
                  fillOpacity: 0.85,
                  color: "#c8bdad",
                  weight: 0.5,
                },

                poi: {
                  radius: 2,
                  fill: true,
                  fillColor: "#988f80",
                  fillOpacity: 0.75,
                  color: "#988f80",
                  weight: 0.5,
                },

                // These are name/label layers. VectorGrid does not
                // draw ordinary text labels as map typography.
                place: [],
                transportation_name: [],
              },
            }
          ).addTo(map!);

        // Normal OSM online raster tiles.
        onlineLayer = L.tileLayer(
          "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
            subdomains: ["a", "b", "c"],
          }
        );

        offlineLayer.on("tileload", () => {
          if (disposed || !usingOffline) return;
          setBaseMapMode("offline");
        });

        offlineLayer.on("tileerror", () => {
          if (disposed || !usingOffline) return;
          setBaseMapMode("unavailable");
        });

        onlineLayer!.on("tileload", () => {
          attemptLoads += 1;
        });

        onlineLayer!.on("tileerror", () => {
          attemptErrors += 1;

          if (!usingOffline) {
            showOffline();
          }
        });

        onlineLayer!.on("load", () => {
          if (disposed) return;

          clearOnlineTimeout();

          if (
            navigator.onLine &&
            attemptLoads > 0 &&
            attemptErrors === 0
          ) {
            showOnline();
          } else {
            showOffline();
          }
        });

        mapRef.current = map;
        scanLayerRef.current = L.layerGroup().addTo(map!);
        droneLayerRef.current = L.layerGroup().addTo(map!);

        window.addEventListener(
          "online",
          handleBrowserOnline
        );

        window.addEventListener(
          "offline",
          handleBrowserOffline
        );

        retryInterval = window.setInterval(() => {
          if (usingOffline && navigator.onLine) {
            attemptOnline();
          }
        }, 30000);

        setReady(true);

        // Keep the offline layer visible while checking the internet.
        if (navigator.onLine) {
          attemptOnline();
        } else {
          showOffline();
        }

        resizeTimeout = window.setTimeout(() => {
          if (!disposed) {
            map?.invalidateSize();
          }
        }, 200);
      } catch (error) {
        console.error("Unable to initialize farm map:", error);

        if (!disposed) {
          setBaseMapMode("unavailable");
        }
      }
    }

    void initializeMap();

    return () => {
      disposed = true;
      attemptId += 1;

      clearOnlineTimeout();

      if (retryInterval !== undefined) {
        window.clearInterval(retryInterval);
      }

      if (resizeTimeout !== undefined) {
        window.clearTimeout(resizeTimeout);
      }

      window.removeEventListener(
        "online",
        handleBrowserOnline
      );

      window.removeEventListener(
        "offline",
        handleBrowserOffline
      );

      map?.remove();

      mapRef.current = null;
      scanLayerRef.current = null;
      droneLayerRef.current = null;
      centeredRef.current = false;
    };

    // The map is created once. Its markers update separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle browser fullscreen changes, including the Escape key.
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(
        document.fullscreenElement === mapCardRef.current
      );

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          mapRef.current?.invalidateSize({
            pan: false,
          });
        });
      });
    }

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  // Enter or exit fullscreen.
  async function toggleFullscreen() {
    const element = mapCardRef.current;

    if (!element) return;

    try {
      if (document.fullscreenElement === element) {
        await document.exitFullscreen();
      } else if (!document.fullscreenElement) {
        if (
          typeof element.requestFullscreen !== "function"
        ) {
          console.error(
            "Fullscreen is not supported by this browser."
          );
          return;
        }

        await element.requestFullscreen();
      }
    } catch (error) {
      console.error(
        "Unable to change map fullscreen mode:",
        error
      );
    }
  }

  // Render the current farmer's scan observations.
  useEffect(() => {
    if (!ready) return;

    void import("leaflet").then((L) => {
      const layer = scanLayerRef.current;
      if (!layer) return;

      layer.clearLayers();

      const located = scans
        .filter(
          (s) =>
            s.latitude !== null &&
            s.longitude !== null
        )
        .slice(0, 90)
        .reverse();

      const points = located.map(
        (s) =>
          [s.latitude!, s.longitude!] as [
            number,
            number
          ]
      );

      if (points.length) {
        L.polyline(points, {
          color: "#37855e",
          weight: 3,
          opacity: 0.7,
          dashArray: "6, 6",
        }).addTo(layer);
      }

      const grouped = new Map<string, Scan[]>();

      located
        .filter(
          (s) =>
            s.status === "disease" ||
            s.status === "pest"
        )
        .forEach((s) => {
          const key =
            `${s.latitude?.toFixed(4)},` +
            `${s.longitude?.toFixed(4)}`;

          grouped.set(key, [
            ...(grouped.get(key) || []),
            s,
          ]);
        });

      Array.from(grouped.values())
        .slice(0, 12)
        .forEach((rows) => {
          const s = rows[0];

          const marker = L.circleMarker(
            [s.latitude!, s.longitude!],
            {
              radius: 7 + Math.min(5, rows.length),
              fillColor:
                s.status === "disease"
                  ? "#db7966"
                  : "#a58dbe",
              color: "white",
              weight: 3,
              fillOpacity: 0.95,
            }
          );

          const popup = document.createElement("div");
          const title = document.createElement("strong");

          title.textContent =
            `${cropName(s.crop)} · ${s.status}`;

          const text = document.createElement("p");
          text.textContent =
            `${rows.reduce(
              (sum, row) => sum + row.count,
              0
            )} observations at this location`;

          popup.append(title, text);
          marker.bindPopup(popup).addTo(layer);
        });
    });
  }, [ready, scans, data.user.isDemo]);

  // Update the drone marker whenever Raspberry Pi GPS changes.
  useEffect(() => {
    if (!ready) return;

    void import("leaflet").then((L) => {
      const layer = droneLayerRef.current;
      const map = mapRef.current;

      if (!layer || !map) return;

      layer.clearLayers();

      if (!hasDroneGps) return;

      const dronePosition: [number, number] = [
        latitude,
        longitude,
      ];

      // Center automatically on the first valid GPS position.
      if (!centeredRef.current) {
        map.setView(dronePosition, 17);
        centeredRef.current = true;
      }

      const marker = L.marker(dronePosition, {
        icon: L.divIcon({
          className: "drone-map-marker",
          html:
            '<span><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.6">' +
            '<circle cx="6" cy="6" r="3"/>' +
            '<circle cx="18" cy="6" r="3"/>' +
            '<circle cx="6" cy="18" r="3"/>' +
            '<circle cx="18" cy="18" r="3"/>' +
            '<path d="m8 8 8 8M8 16l8-8"/>' +
            '<rect x="9" y="9" width="6" height="6" rx="2" fill="white"/>' +
            "</svg></span>",
          iconSize: [42, 42],
          iconAnchor: [21, 21],
        }),
      });

      const updated = data.telemetry?.updatedAt
        ? new Date(
            data.telemetry.updatedAt
          ).toLocaleTimeString()
        : "Unknown";

      marker
        .bindPopup(
          `Drone GPS location · Last update: ${updated}`
        )
        .addTo(layer);
    });
  }, [
    ready,
    hasDroneGps,
    latitude,
    longitude,
    data.telemetry?.updatedAt,
  ]);

  const coordinateText = hasDroneGps
    ? `${Math.abs(latitude).toFixed(5)}° ${latitude >= 0 ? "N" : "S"}, ` +
      `${Math.abs(longitude).toFixed(5)}° ${longitude >= 0 ? "E" : "W"}`
    : "Waiting for drone GPS coordinates";

  const updateText = data.user.isDemo
    ? "Sample location"
    : hasDroneGps && data.telemetry?.updatedAt
      ? `Last update: ${new Date(
          data.telemetry.updatedAt
        ).toLocaleTimeString()}`
      : "No drone GPS fix";

  const dronePosition: [number, number] = [
    latitude,
    longitude,
  ];

  return (
    <section
      ref={mapCardRef}
      className="panel map-card"
    >
      <div className="panel-heading">
        <div className="heading-with-icon">
          <MapPin size={18} />
          <h2>Field map</h2>
        </div>

        <div className="map-heading-actions">
          <span className="badge badge-neutral">
            {data.user.isDemo
              ? "Demo route"
              : hasDroneGps
                ? "Drone GPS"
                : "Waiting for GPS"}
          </span>

          <button
            type="button"
            className="icon-button map-fullscreen-button"
            aria-label={
              isFullscreen
                ? "Exit fullscreen map"
                : "Open fullscreen map"
            }
            aria-pressed={isFullscreen}
            title={
              isFullscreen
                ? "Exit fullscreen (Esc)"
                : "View map fullscreen"
            }
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 size={20} />
            ) : (
              <Maximize2 size={20} />
            )}
          </button>
        </div>
      </div>

      <div className="map-frame">
        <div
          ref={container}
          className="leaflet-container-wrap"
        />

        {baseMapMode === "offline" && (
          <div className="map-offline" role="status">
            Offline map · Rodriguez, Rizal
          </div>
        )}

        {baseMapMode === "unavailable" && (
          <div className="map-offline" role="alert">
            Map unavailable. Check the local tile server.
          </div>
        )}

        <button
          type="button"
          className="map-locate icon-button"
          aria-label="Center map on drone"
          title="Center map on drone"
          disabled={!hasDroneGps}
          onClick={() =>
            mapRef.current?.setView(dronePosition, 18)
          }
        >
          <LocateFixed size={19} />
        </button>
      </div>

      <div className="map-legend">
        <span>
          <i className="dot-green" />
          Scanned route
        </span>
        <span>
          <i className="dot-red" />
          Disease
        </span>
        <span>
          <i className="dot-purple" />
          Pest
        </span>
      </div>

      <div className="map-coordinates">
        <MapPin size={13} />
        {coordinateText}
        <span>{updateText}</span>
      </div>
    </section>
  );
}
