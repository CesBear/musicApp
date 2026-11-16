import type { NextConfig } from "next"

// Cabeceras de seguridad para todas las rutas. A propósito NO hay una CSP completa (scripts,
// estilos, workers): alphaTab, las fuentes y el audio cargan workers/worklets/soundfonts y una
// política amplia podría romperlos. Solo `frame-ancestors`: ningún sitio puede meter la app en
// un iframe (clickjacking). La app no se enmarca a sí misma (los PDF se abren en otra pestaña);
// si algún día se embebe un PDF propio en un <iframe>, pasar a SAMEORIGIN / 'self'.
const securityHeaders = [
  { key: "X-Frame-Options",         value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options",  value: "nosniff" },
  { key: "Referrer-Policy",         value: "strict-origin-when-cross-origin" },
]

const nextConfig: NextConfig = {
  turbopack: {},  // alphaTab worker/worklet/soundfont are static assets in /public — no bundler config needed
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig
