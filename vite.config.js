import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Ensure large video files are served correctly in dev
  assetsInclude: ["**/*.mp4"],
  server: {
    port: 3000,
  },
});
