import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    root: "ui/src",
    include: ["**/*.test.ts"],
  },
});
