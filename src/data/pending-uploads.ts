"use client";

import type { Detection } from "@/lib/types";

export type PendingUploadType = "capture" | "recording" | "observation";
export interface PendingUpload {
  id: string;
  userId: string;
  farmId?: string; // Missing on pre-migration uploads: they belong to the original farm.
  type: PendingUploadType;
  dataUrl: string;
  createdAt: number;
  detections?: Detection[];
}

const DB_NAME = "lookupdrone-local-uploads";
const STORE = "pending";
let opening: Promise<IDBDatabase> | null = null;
const syncing = new Set<string>();

function openDb() {
  if (!globalThis.indexedDB) return Promise.reject(new Error("Local image storage is unavailable in this browser."));
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("userId", "userId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = null; reject(request.error || new Error("Could not open local image storage.")); };
    request.onblocked = () => { opening = null; reject(new Error("Close another Look UpDrone tab to finish local storage setup.")); };
  });
  return opening;
}

export async function queueLocalUpload(item: PendingUpload) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not save the photo on this device."));
    tx.onabort = () => reject(tx.error || new Error("Local photo save was interrupted."));
  });
  window.dispatchEvent(new Event("lookupdrone-upload-queued"));
}

export async function listLocalUploads(userId: string) {
  const db = await openDb();
  return new Promise<PendingUpload[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).index("userId").getAll(userId);
    request.onsuccess = () => resolve((request.result as PendingUpload[]).sort((a, b) => a.createdAt - b.createdAt));
    request.onerror = () => reject(request.error || new Error("Could not read locally saved photos."));
  });
}

async function removeLocalUpload(id: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Could not clear a synced photo."));
  });
}

export async function syncLocalUploads(userId: string) {
  if (!navigator.onLine || syncing.has(userId)) return { remaining: (await listLocalUploads(userId)).length, synced: 0 };
  syncing.add(userId);
  let synced = 0;
  try {
    const items = await listLocalUploads(userId);
    for (const item of items) {
      try {
        if (item.type === "observation") {
          const response = await fetch("/api/detect", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: item.dataUrl, record: true, clientId: item.id, farmId: item.farmId || item.userId }),
          });
          const result = await response.json().catch(() => ({}));
          if (result.savedCaptureId) {
            if (result.error) break;
            await removeLocalUpload(item.id);
            synced++;
            continue;
          }
          if (response.status === 429 || response.status >= 500 || result.connected) break;
        }
        const response = await fetch("/api/captures", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl: item.dataUrl, farmId: item.farmId || item.userId, type: item.type === "recording" ? "recording" : "capture", clientId: item.id, detections: item.detections }),
        });
        if (!response.ok) break;
        await removeLocalUpload(item.id);
        synced++;
      } catch {
        break;
      }
    }
    return { remaining: (await listLocalUploads(userId)).length, synced };
  } finally {
    syncing.delete(userId);
  }
}
