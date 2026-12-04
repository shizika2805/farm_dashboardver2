import type { GridLayer } from "leaflet";

function importLeaflet() {
  return import("leaflet");
}

export type LeafletModule = Awaited<
  ReturnType<typeof importLeaflet>
>;

// Keep the original Leaflet module type for map operations.
// Give the browser plugin a mutable copy to extend.
export type PluginLeaflet = LeafletModule & {
  vectorGrid?: {
    protobuf: (
      url: string,
      options: Record<string, unknown>
    ) => GridLayer;
  };
  canvas: LeafletModule["canvas"] & {
    tile: unknown;
  };
};

// Loads Leaflet and the VectorGrid plugin (used by the offline map).
export async function loadLeaflet() {
  const leafletModule = await importLeaflet();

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
        reject(new Error("Unable to load Leaflet.VectorGrid."));

      document.head.appendChild(script);
    });
  }

  return { L: leafletModule, vectorL: pluginL };
}

export function checkVectorGrid(vectorL: PluginLeaflet) {
  if (!vectorL.vectorGrid?.protobuf || !vectorL.canvas?.tile) {
    throw new Error("Leaflet.VectorGrid failed to register.");
  }
}