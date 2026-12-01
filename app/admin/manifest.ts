import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    id: "/admin",
    name: "SOLE MARKET PH Admin",
    short_name: "SOLE ADMIN",
    description: "SOLE MARKET PH administration workspace",
    start_url: "/admin",
    scope: "/admin",
    display: "standalone",
    orientation: "any",
    background_color: "#f3f6fb",
    theme_color: "#101b2e",
    icons: [
      { src: "/sole-market-logo.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/sole-market-logo.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
    ]
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
