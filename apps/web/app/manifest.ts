import type { MetadataRoute } from "next";

export const dynamic = "force-static";
const base = process.env.BASE_PATH || "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/`, start_url: `${base}/`, scope: `${base}/`,
    name: "GraphSmart", short_name: "GraphSmart",
    description: "Interactive math graphs and physics simulations",
    display: "standalone", background_color: "#ffffff", theme_color: "#ffffff",
    categories: ["education"],
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}/icon-maskable.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Speed Trig", url: `${base}/#trig` },
      { name: "Plotter", url: `${base}/#plot` },
    ],
  };
}
