import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// 순수 함수 단위 테스트만 (브라우저·React 렌더 없음)
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
