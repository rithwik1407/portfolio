import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@content": path.resolve(import.meta.dirname, "../content"), "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "jsdom", include: ["tests/unit/**/*.test.{ts,tsx}"], setupFiles: ["tests/unit/setup.ts"], env: { NEXT_PUBLIC_API_URL: "http://api.test" } },
});
