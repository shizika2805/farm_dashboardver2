import type { Map as LeafletMap, GridLayer, TileLayer } from "leaflet";
import type { BaseMapMode } from "./map-types";

// Decides when to show the local (offline) map
// and when to show the online map.
export function createTileSwitcher(
  setBaseMapMode: (mode: BaseMapMode) => void
) {
  let disposed = false;
  let map: LeafletMap | null = null;
  let onlineLayer: TileLayer | null = null;
  let offlineLayer: GridLayer | null = null;

  let retryInterval: number | undefined;
  let onlineTimeout: number | undefined;

  let attemptId = 0;
  let attemptLoads = 0;
  let attemptErrors = 0;
  let usingOffline = true;

  function attach(
    newMap: LeafletMap,
    newOnlineLayer: TileLayer,
    newOfflineLayer: GridLayer
  ) {
    map = newMap;
    onlineLayer = newOnlineLayer;
    offlineLayer = newOfflineLayer;
  }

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

    setBaseMapMode(offlineLayer ? "offline" : "unavailable");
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

  // Events coming from the two map layers.
  function onOfflineTileLoad() {
    if (disposed || !usingOffline) return;
    setBaseMapMode("offline");
  }

  function onOfflineTileError() {
    if (disposed || !usingOffline) return;
    setBaseMapMode("unavailable");
  }

  function onOnlineTileLoad() {
    attemptLoads += 1;
  }

  function onOnlineTileError() {
    attemptErrors += 1;

    if (!usingOffline) {
      showOffline();
    }
  }

  function onOnlineLayerLoad() {
    if (disposed) return;

    clearOnlineTimeout();

    // Leaflet fires load while finishing its tile callback. Removing the
    // layer synchronously here can leave that callback with a null map.
    const completedAttempt = attemptId;
    queueMicrotask(() => {
      if (disposed || completedAttempt !== attemptId) return;
      if (navigator.onLine && attemptLoads > 0 && attemptErrors === 0) {
        showOnline();
      } else {
        showOffline();
      }
    });
  }

  // Watch the browser's online/offline events and retry every 30 seconds.
  function startListening() {
    window.addEventListener("online", handleBrowserOnline);
    window.addEventListener("offline", handleBrowserOffline);

    retryInterval = window.setInterval(() => {
      if (usingOffline && navigator.onLine) {
        attemptOnline();
      }
    }, 30000);
  }

  function dispose() {
    disposed = true;
    attemptId += 1;

    clearOnlineTimeout();

    if (retryInterval !== undefined) {
      window.clearInterval(retryInterval);
    }

    window.removeEventListener("online", handleBrowserOnline);
    window.removeEventListener("offline", handleBrowserOffline);
  }

  return {
    attach,
    attemptOnline,
    showOffline,
    startListening,
    dispose,
    onOfflineTileLoad,
    onOfflineTileError,
    onOnlineTileLoad,
    onOnlineTileError,
    onOnlineLayerLoad,
  };
}