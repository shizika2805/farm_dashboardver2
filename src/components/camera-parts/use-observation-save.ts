"use client";

import { useCallback, useRef, useState } from "react";

// Remembers when the farmer pressed "Save observation".
export function useObservationSave() {
  const saveRequestedRef = useRef(false);
  const saveClientIdRef = useRef<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // Forgets any save request (used when the camera starts or stops).
  const resetSave = useCallback(() => {
    saveRequestedRef.current = false;
    saveClientIdRef.current = null;
    setSavePending(false);
    setSaveMessage("");
  }, []);

  function requestObservationSave() {
    if (savePending) {
      saveRequestedRef.current = false;
      saveClientIdRef.current = null;
      setSavePending(false);
      setSaveMessage("Save cancelled.");
      return;
    }
    saveRequestedRef.current = true;
    saveClientIdRef.current = crypto.randomUUID();
    setSavePending(true);
    setSaveMessage("Hold one plant steady. It will save after a clear result.");
  }

  return {
    saveRequestedRef,
    saveClientIdRef,
    savePending,
    setSavePending,
    saveMessage,
    setSaveMessage,
    resetSave,
    requestObservationSave,
  };
}