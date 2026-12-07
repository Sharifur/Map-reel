import type { Metadata } from "next";
import "@fontsource/bebas-neue/400.css";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "MapReel · Animated route videos",
  description: "Pick a start point and destinations, choose how you travel, and export an animated map video as MP4.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
