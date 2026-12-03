import type { Metadata } from "next";
import type { Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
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
export default function RootLayout({ children }: { children: ReactNode }) { return <html lang="en" suppressHydrationWarning><body>{children}</body></html>; }
