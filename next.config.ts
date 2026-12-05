import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Las fotos de productos se sirven desde Storage: solo se permite ese host.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;

// Google Analytics 4: sus dominios solo entran a la CSP si está activado. Sin
// los de publicidad (Google Signals).
const analitica = process.env.NEXT_PUBLIC_GA_ID
  ? {
      script: " https://*.googletagmanager.com",
      img: " https://*.google-analytics.com https://*.googletagmanager.com",
      connect:
        " https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
    }
  : { script: "", img: "", connect: "" };

// Google Maps (mapa y sugerencias del domicilio): los orígenes de la lista de
// permitidos de su documentación.
// https://developers.google.com/maps/documentation/javascript/content-security-policy
const mapas = {
  script:
    " https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.ggpht.com https://*.googleusercontent.com blob:",
  img: " https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com",
  connect: " https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:",
};

const contentSecurityPolicy = [
  "default-src 'self'",
  `img-src 'self' data: blob:${supabase ? ` ${supabase.origin}` : ""}${analitica.img}${mapas.img}`,
  "font-src 'self' https://fonts.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  // En desarrollo React usa eval para reconstruir en el navegador las pilas de
  // errores del servidor; en producción no se necesita.
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.instagram.com${analitica.script}${mapas.script}${isDev ? " 'unsafe-eval'" : ""}`,
  // Iframes: el widget de Turnstile y los embeds de Instagram (embed.js, que
  // solo se carga con consentimiento, los crea en www.instagram.com).
  "frame-src 'self' https://challenges.cloudflare.com https://www.instagram.com https://*.google.com",
  `connect-src 'self'${analitica.connect}${mapas.connect}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: supabase
      ? [
          {
            protocol: supabase.protocol === "http:" ? "http" : "https",
            hostname: supabase.hostname,
            port: supabase.port,
            pathname: "/storage/v1/object/public/productos/**",
          },
        ]
      : [],
  },
  experimental: {
    // Para subir fotos desde el panel (el máximo por defecto es 1 MB). El
    // navegador las reduce antes de enviarlas.
    serverActions: { bodySizeLimit: "2mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      // El panel nunca debe aparecer en buscadores y, como muestra datos
      // personales, ni el navegador ni un intermediario deben guardarlo.
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      // Lo mismo para las cuentas de clientes y su ingreso.
      ...["/cuenta/:path*", "/ingresar"].map((source) => ({
        source,
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      })),
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
        ],
      },
    ];
  },
};

export default nextConfig;
