import type { MetadataRoute } from "next";

/** Lets the site open without browser bars when added to a phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NothingMoe",
    short_name: "NothingMoe",
    start_url: "/",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#000000",
    theme_color: "#050505",
    icons: [
      { src: "/mark-256.png", sizes: "256x256", type: "image/png" },
      { src: "/mark.png", sizes: "1024x1024", type: "image/png" },
    ],
  };
}
