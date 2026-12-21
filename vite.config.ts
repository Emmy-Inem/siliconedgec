import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import backend from "./config/supabase-public.json";
import { LocalSandboxCheckoutEngine } from "./src/lib/dev-sandbox-checkout";

/**
 * Dev-only middleware for safe local testing of guest checkout without
 * touching live payment credentials or writing to the production database.
 * Never included in production builds.
 */
function localGuestCheckoutSandboxPlugin(): Plugin {
  const fetchPublishedCourse = async (courseIdOrSlug: string) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(courseIdOrSlug);
    const filter = isUuid
      ? `id=eq.${encodeURIComponent(courseIdOrSlug)}`
      : `slug=eq.${encodeURIComponent(courseIdOrSlug)}`;
    const url = `${backend.url}/rest/v1/courses?${filter}&is_published=eq.true&select=id,slug,title,price,start_date,duration_weeks,duration_hours&limit=1`;
    const res = await fetch(url, {
      headers: {
        apikey: backend.publishableKey,
        Authorization: `Bearer ${backend.publishableKey}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) return null;
    return {
      id: String(row.id),
      slug: String(row.slug),
      title: String(row.title),
      price: Number(row.price),
      start_date: typeof row.start_date === "string" ? row.start_date : null,
      duration_weeks: row.duration_weeks != null ? Number(row.duration_weeks) : null,
      duration_hours: row.duration_hours != null ? Number(row.duration_hours) : null,
    };
  };

  const engine = new LocalSandboxCheckoutEngine(fetchPublishedCourse);

  return {
    name: "sec-local-guest-checkout-sandbox",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__local_sandbox/guest-checkout", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }
        const chunks: Buffer[] = [];
        req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        req.on("end", async () => {
          try {
            const raw = Buffer.concat(chunks).toString("utf8");
            const body = raw ? JSON.parse(raw) : {};
            const host = req.headers.host || "localhost:8080";
            const origin = `http://${host}`;
            const result = await engine.handle(body, origin);
            res.statusCode = result.status;
            res.setHeader("Content-Type", "application/json");
            res.setHeader("Cache-Control", "no-store");
            res.end(JSON.stringify(result.data));
          } catch (err) {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: err instanceof Error ? err.message : "Bad request" }));
          }
        });
      });
    },
  };
}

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
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "development" && localGuestCheckoutSandboxPlugin(),
  ].filter(Boolean),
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
