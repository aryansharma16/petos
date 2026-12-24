import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    // This package's imports only resolve through a bundler.
    server: { deps: { inline: ["@material/material-color-utilities"] } },
  },
});
