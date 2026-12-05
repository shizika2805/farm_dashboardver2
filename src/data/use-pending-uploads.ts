"use client";

import { useEffect, useState } from "react";
import { listLocalUploads, syncLocalUploads } from "@/data/pending-uploads";

// Photos saved offline wait on this device; this syncs them when the connection is back and counts what is left.
export function usePendingUploads(userId: string | undefined, refresh: () => void | Promise<void>, toast: (text: string, isError?: boolean) => void) {
  const [pendingUploads, setPendingUploads] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let busy = false;
    const sync = async () => {
      if (busy) return;
      busy = true;
      try {
        const local = await listLocalUploads(userId);
        if (active) setPendingUploads(local.length);
        if (navigator.onLine && local.length) {
          const result = await syncLocalUploads(userId);
          if (!active) return;
          setPendingUploads(result.remaining);
          if (result.synced) {
            toast(`${result.synced} saved item${result.synced === 1 ? "" : "s"} synced to History.`);
            void refresh();
          }
        }
      } catch { /* Keep local evidence queued and expose the connection status in the banner. */ }
      finally { busy = false; }
    };
    const onlineAgain = () => void sync();
    const queued = () => void sync();
    void sync();
    const interval = setInterval(() => void sync(), 30000);
    window.addEventListener("online", onlineAgain);
    window.addEventListener("lookupdrone-upload-queued", queued);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("online", onlineAgain);
      window.removeEventListener("lookupdrone-upload-queued", queued);
    };
  }, [userId, refresh, toast]);

  return pendingUploads;
}
