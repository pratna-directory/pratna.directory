import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * What a phone or computer needs to install the site as an app: its name, icons and colours. Next
 * serves this at /manifest.webmanifest and links it from every page. The service worker in
 * public/sw.js keeps entries you've opened readable offline.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${SITE_NAME} · Pratna`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "bn",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FDFCF7",
    theme_color: "#FDFCF7",
    categories: ["education", "reference", "books"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "প্রত্নশাস্ত্র · Pratnaśāstra", url: "/shastra", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "প্রত্নকোষ · Pratnakoṣa", url: "/kosha", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "নির্দেশিকা · Guide", url: "/guide", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
