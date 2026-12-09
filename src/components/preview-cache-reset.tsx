"use client";

import { useEffect } from "react";

// Dev-only preview cache reset: unregisters the shell service worker and clears
// preview caches on e2b.app / arena.site so the latest build loads on refresh.
// Runs in a client effect (no script tag) to avoid React script-tag warnings.
export function PreviewCacheReset() {
  useEffect(() => {
    if (
      !(location.hostname.endsWith(".e2b.app") || location.hostname.endsWith(".arena.site")) ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        const ours = registrations.filter((registration) => {
          const worker = registration.active || registration.waiting || registration.installing;
          return worker && new URL(worker.scriptURL).pathname === "/sw.js";
        });
        if (!ours.length) return;
        const wasControlled = !!navigator.serviceWorker.controller;
        await Promise.all(ours.map((registration) => registration.unregister()));
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith("lookupdrone-shell-"))
              .map((key) => caches.delete(key)),
          );
        }
        if (wasControlled && !sessionStorage.getItem("lookupdrone-preview-cache-reset")) {
          sessionStorage.setItem("lookupdrone-preview-cache-reset", "1");
          location.reload();
        }
      })
      .catch(() => {});
  }, []);

  return null;
}
