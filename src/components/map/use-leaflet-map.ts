"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { checkVectorGrid, loadLeaflet } from "./load-leaflet";
import type { BaseMapMode } from "./map-types";
import { offlineTileStyles } from "./offline-map-style";
import { createTileSwitcher } from "./tile-switcher";

// Creates the Leaflet map once, with the offline and online layers.
export function useLeafletMap(latitude: number, longitude: number) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const scanLayerRef = useRef<LayerGroup | null>(null);
  const droneLayerRef = useRef<LayerGroup | null>(null);
  const centeredRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [baseMapMode, setBaseMapMode] =
    useState<BaseMapMode>("checking");

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;
    let resizeTimeout: number | undefined;

    const switcher = createTileSwitcher(setBaseMapMode);

    async function initializeMap() {
      try {
        const { L, vectorL } = await loadLeaflet();

        if (disposed || !container.current) return;

        checkVectorGrid(vectorL);

        map = L.map(container.current, {
          zoomControl: true,
          scrollWheelZoom: false,
          minZoom: 4,
          maxZoom: 19,
        }).setView([latitude, longitude], 17);

        map!.getContainer().style.backgroundColor = "#eef1ec";

        // Local Rodriguez vector tiles.
        // The generated MBTiles data has a maximum native zoom of 15.
        const offlineLayer = vectorL
          .vectorGrid!.protobuf("/api/offline-tiles/{z}/{x}/{y}", {
            rendererFactory: vectorL.canvas.tile,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            minZoom: 4,
            maxNativeZoom: 15,
            maxZoom: 19,
            keepBuffer: 2,
            updateWhenIdle: true,
            vectorTileLayerStyles: offlineTileStyles,
          })
          .addTo(map!);

        // Normal OSM online raster tiles.
        const onlineLayer = L.tileLayer(
          "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
            maxZoom: 19,
            subdomains: ["a", "b", "c"],
          }
        );

        switcher.attach(map!, onlineLayer, offlineLayer);

        offlineLayer.on("tileload", switcher.onOfflineTileLoad);
        offlineLayer.on("tileerror", switcher.onOfflineTileError);
        onlineLayer.on("tileload", switcher.onOnlineTileLoad);
        onlineLayer.on("tileerror", switcher.onOnlineTileError);
        onlineLayer.on("load", switcher.onOnlineLayerLoad);

        mapRef.current = map;
        scanLayerRef.current = L.layerGroup().addTo(map!);
        droneLayerRef.current = L.layerGroup().addTo(map!);

        switcher.startListening();

        setReady(true);

        // Keep the offline layer visible while checking the internet.
        if (navigator.onLine) {
          switcher.attemptOnline();
        } else {
          switcher.showOffline();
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
      switcher.dispose();

      if (resizeTimeout !== undefined) {
        window.clearTimeout(resizeTimeout);
      }

      map?.remove();

      mapRef.current = null;
      scanLayerRef.current = null;
      droneLayerRef.current = null;
      centeredRef.current = false;
    };

    // The map is created once. Its markers update separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    container,
    mapRef,
    scanLayerRef,
    droneLayerRef,
    centeredRef,
    ready,
    baseMapMode,
  };
}