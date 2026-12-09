import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { business } from "@content/business";

// Imagen para compartir el sitio: logo, nombre y la frase de content/business.ts.
// Colores de globals.css (aquí no se pueden leer los tokens CSS).
const PRIMARY = "#0a3871";
const BRAND_RED = "#d62828";
const GRAY_TEXT = "#475569";

export const alt = `${business.tradeName}: ${business.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), "public/brand/logo-aqua-header.png"), "base64");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderBottom: `16px solid ${PRIMARY}`,
          padding: "0 80px",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/png;base64,${logo}`} alt="" width={432} height={240} />
        <div style={{ marginTop: 32, fontSize: 64, fontWeight: 700, color: PRIMARY }}>
          {business.tradeName}
        </div>
        <div
          style={{ marginTop: 12, width: 96, height: 6, borderRadius: 3, background: BRAND_RED }}
        />
        <div
          style={{
            marginTop: 24,
            fontSize: 34,
            color: GRAY_TEXT,
            textAlign: "center",
            maxWidth: 960,
          }}
        >
          {business.tagline}
        </div>
      </div>
    ),
    size,
  );
}
