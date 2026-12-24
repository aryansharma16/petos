import type { MetadataRoute } from "next";
import { DEFAULT_PRESET } from "@/theme/presets";

export default function manifest(): MetadataRoute.Manifest {
  const { background, primary } = DEFAULT_PRESET.palettes.light;
  return {
    name: "PetOS",
    short_name: "PetOS",
    description: "Care, health and memories for every pet in your home.",
    start_url: "/",
    display: "standalone",
    background_color: background,
    theme_color: primary,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
