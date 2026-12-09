import type { MetadataRoute } from "next";

/** Lets a phone add r8t to its home screen. Served signed out, and holds nothing personal. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "r8t",
    short_name: "r8t",
    description: "Rate your days and the things you experience.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#eef1f4",
    theme_color: "#eef1f4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
