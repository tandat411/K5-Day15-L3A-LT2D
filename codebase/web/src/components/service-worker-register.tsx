"use client";

import { useEffect } from "react";

// Registers /sw.js once. In development it is skipped so hot reload is never served stale.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((error) => {
      console.warn("[pwa] service worker registration failed", error);
    });
  }, []);
  return null;
}
