import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const VENDORS: [name: string, packages: RegExp][] = [
  ["react", /node_modules\/(react|react-dom|react-router|scheduler)\//],
  ["animation", /node_modules\/(gsap|@gsap|motion|motion-dom|motion-utils|framer-motion)\//],
  ["katex", /node_modules\/katex\//],
  ["editor", /node_modules\/(@tiptap|prosemirror-[a-z]+|linkifyjs|marked)\//],
];

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: { manualChunks: (id) => VENDORS.find(([, packages]) => packages.test(id))?.[0] },
    },
  },
  base: mode === "desktop" ? "./" : "/",
}));
