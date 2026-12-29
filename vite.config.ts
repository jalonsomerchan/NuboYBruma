import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      manifest: {
        name: "Nubo & Bruma",
        short_name: "Nubo & Bruma",
        lang: "es",
        orientation: "landscape",
        display: "fullscreen",
        theme_color: "#081951",
        background_color: "#081951",
        icons: [192, 512].map((n) => ({
          src: "icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        skipWaiting: false,
        clientsClaim: false,
        maximumFileSizeToCacheInBytes: 5000000,
        globPatterns: ["**/*.{html,js,css,woff2,webp,png,webmanifest}"],
      },
    }),
  ],
});
