import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), cloudflare()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // qrcode 의 Node 엔트리는 Workers 에서 로드되지 않으므로 브라우저 빌드를 쓴다.
      qrcode: "qrcode/lib/browser.js",
    },
  },
});
