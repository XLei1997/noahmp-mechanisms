import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react(), {
    name:"katex-local-woff2",
    enforce:"pre",
    transform(css, id) {
      if (!id.endsWith("/katex/dist/katex-swap.min.css")) return;
      // Keep only modern local font files, before Vite resolves CSS URLs.
      return css.replace(/,url\(fonts\/KaTeX_[^)]*\.(?:woff|ttf)\)\s*format\("[^"]+"\)/g,"");
    }
  }],
  build: {
    license: { fileName: "third-party-licenses.md" },
    rolldownOptions: {
      output: {
        postBanner: "/* Third-party notices: ../third-party-licenses.md and ../vite-license.txt */",
      },
    },
  },
});
