import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Padel Coach Live",
        short_name: "Padel Coach Live",
        theme_color: "#102139",
        icons: [192, 512].map((size) => ({
          src: "/icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        cacheId: "padel-live-v2",
        globPatterns: ["**/*.{html,js,css,png,ico,woff2}"],
      },
    }),
  ],
});
