import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/admin/",
    name: "SOLE MARKET PH Admin",
    short_name: "SOLE ADMIN",
    description: "SOLE MARKET PH administration workspace",
    start_url: "/admin/",
    scope: "/admin/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#f3f6fb",
    theme_color: "#101b2e",
    prefer_related_applications: false,
    icons: [
      {
        src: "/sole-market-app-icon-v2.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/sole-market-app-icon-v2.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "any maskable",
      },
    ],
  };
}
