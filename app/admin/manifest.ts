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
    orientation: "any",
    background_color: "#f3f6fb",
    theme_color: "#101b2e",
    prefer_related_applications: false,
    icons: [
      { src: "/sole-admin-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/sole-admin-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
    ]
  };
}
