import type { Metadata } from "next";
import type { Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import "./globals.css";
import "./styles/monitoring-setup.css";
import "./styles/dashboard.css";
export const metadata: Metadata = {
  title: "Look UpDrone — A healthier harvest starts here",
  description: "A clearer picture of your farm. Connected drone monitoring, crop health insights, and thoughtful predictions for bitter gourd, chili, and tomato.",
  icons: { icon: "/icon.svg" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#153a2a",
};
const previewCacheReset = `
  if ((location.hostname.endsWith('.e2b.app') || location.hostname.endsWith('.arena.site')) && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(async registrations => {
      const ours = registrations.filter(registration => {
        const worker = registration.active || registration.waiting || registration.installing;
        return worker && new URL(worker.scriptURL).pathname === '/sw.js';
      });
      if (!ours.length) return;
      const wasControlled = !!navigator.serviceWorker.controller;
      await Promise.all(ours.map(registration => registration.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith('lookupdrone-shell-')).map(key => caches.delete(key)));
      }
      if (wasControlled && !sessionStorage.getItem('lookupdrone-preview-cache-reset')) {
        sessionStorage.setItem('lookupdrone-preview-cache-reset', '1');
        location.reload();
      }
    }).catch(() => {});
  }
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {process.env.NODE_ENV === "development" && (
          <Script strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: previewCacheReset }} />
        )}
        {children}
      </body>
    </html>
  );
}
