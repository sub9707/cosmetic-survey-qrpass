import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), cloudflare()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // qrcode 의 Node 엔트리는 pngjs/stream/util.inherits 를 끌어와 Workers에서 로드 실패한다.
      // SVG 렌더러만 쓰므로 브라우저 빌드(순수 JS)로 고정.
      qrcode: "qrcode/lib/browser.js",
    },
  },
});
