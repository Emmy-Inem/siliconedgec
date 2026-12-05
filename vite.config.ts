import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import backend from "./config/supabase-public.json";

// Pin the owned backend independently of Lovable-managed build variables.
// This checked-in configuration contains only the public browser key.
// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  return {
  define: {
    "import.meta.env.VITE_SUPABASE_DIRECT_AUTH": JSON.stringify(String(backend.directAuth)),
    "import.meta.env.VITE_SUPABASE_APPLE_ENABLED": JSON.stringify(String(backend.appleEnabled)),
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(backend.url),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
      backend.publishableKey,
    ),
    "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(
      backend.projectId,
    ),
  },
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    watch: {
      ignored: ["**/.git/**", "**/node_modules/**", "**/supabase/**", "**/.github/**"],
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // jspdf, html2canvas and recharts are deliberately not named here: a manual
        // chunk also absorbs shared helpers, so the homepage preloaded ~330 KB of PDF
        // and chart code. Unforced, they load only with the lazy pages that use them.
        manualChunks: {
          "vendor-framer": ["framer-motion"],
          "vendor-supabase": ["@supabase/supabase-js"],
          "vendor-query": ["@tanstack/react-query"],
        },
      },
    },
  },
  };
});
