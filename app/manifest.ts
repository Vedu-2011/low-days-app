import type { MetadataRoute } from "next";
import { act } from "@/lib/i18n/actions";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: act.manifest.name,
    short_name: act.manifest.name,
    description: act.install.description,
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBF6EE",
    theme_color: "#FBF6EE",
    categories: ["health", "medical"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: act.manifest.shortcutStart, short_name: "My plan", url: "/start", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
      { name: act.manifest.shortcutSample, short_name: "Sample", url: "/plan?demo=sam", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
