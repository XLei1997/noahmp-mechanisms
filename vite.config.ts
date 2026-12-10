import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    license: { fileName: "third-party-licenses.md" },
    rolldownOptions: {
      output: {
        postBanner: "/* Third-party notices: ../third-party-licenses.md and ../vite-license.txt */",
      },
    },
  },
});
