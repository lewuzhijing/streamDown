import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  worker: {
    format: "es",
  },
  // 优化 Worker 相关依赖
  optimizeDeps: {
    exclude: ["monaco-editor"],
  },
});
