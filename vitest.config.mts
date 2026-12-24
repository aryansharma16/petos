import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path("./src"),
      // Only a bundler can enforce this marker; outside one it would always throw.
      "server-only": path("./tests/server-only.ts"),
    },
  },
  test: {
    // This package's imports only resolve through a bundler.
    server: { deps: { inline: ["@material/material-color-utilities"] } },
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: "tests/integration/setup.ts",
          setupFiles: "tests/integration/env.ts",
        },
      },
    ],
  },
});
