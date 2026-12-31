import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteConfig, siteDomain } from "@/config/site";
import { brandPalette } from "./brand-colors";

// Images are rendered at build time by `next/og`, which reads neither WOFF2 nor variable fonts: these are static WOFF
// instances of the faces in `src/app/fonts.ts` (same folder and licenses). Swap them too when you change the fonts.
const FONT_DIR = join(process.cwd(), "src", "styles", "fonts");
const HEADING_FONT_FILE = "bricolage-grotesque-latin-700-normal.woff";
const TEXT_FONT_FILE = "figtree-latin-400-normal.woff";

const HEADING = "Heading";
const TEXT = "Text";

const palette = brandPalette(siteConfig.theme.primaryColor);

/** The brand: four tapering rosewood bars on a tropical green tile, as in the header. */
export const BRAND_TILE = "#0f3d2a";
const WOOD = "linear-gradient(180deg, #d08a52, #9a5127 55%, #6a3014)";
const BAR_HEIGHTS = [0.7, 0.61, 0.52, 0.43] as const;

/** The faces the images use, read from disk once per image. */
export async function imageFonts() {
  const [heading, text] = await Promise.all([
    readFile(join(FONT_DIR, HEADING_FONT_FILE)),
    readFile(join(FONT_DIR, TEXT_FONT_FILE)),
  ]);
  return [
    {
      name: HEADING,
      data: heading,
      weight: 700 as const,
      style: "normal" as const,
    },
    { name: TEXT, data: text, weight: 400 as const, style: "normal" as const },
  ];
}

/** The brand mark filling the image. `radius` 0 for platforms that round it themselves. */
export function BrandMark({ size, radius }: { size: number; radius: number }) {
  const bar = Math.max(Math.round(size * 0.13), 3);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.max(Math.round(size * 0.055), 1),
        borderRadius: radius,
        background: `radial-gradient(circle at 50% 30%, #1d6b48, ${BRAND_TILE} 70%)`,
      }}
    >
      {BAR_HEIGHTS.map((height) => (
        <div
          key={height}
          style={{
            display: "flex",
            width: bar,
            height: Math.round(size * height),
            borderRadius: Math.max(Math.round(bar * 0.3), 1),
            background: WOOD,
          }}
        />
      ))}
    </div>
  );
}

/** Eight bars and their tubes, the hero of the social card. */
function CardMarimba() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
        style={{ display: "flex", alignItems: "center", gap: 12, height: 300 }}
      >
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            style={{
              display: "flex",
              width: 44,
              height: Math.round(300 * (1 - (0.3 * index) / 7)),
              borderRadius: 12,
              background: WOOD,
              boxShadow: "0 18px 24px -14px rgba(40, 12, 0, 0.7)",
            }}
          />
        ))}
      </div>
      <div
        style={{
          display: "flex",
          height: 14,
          borderRadius: 7,
          background: "linear-gradient(180deg, #6f3f21, #331a0c)",
        }}
      />
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            style={{ display: "flex", width: 44, justifyContent: "center" }}
          >
            <div
              style={{
                display: "flex",
                width: 24,
                height: Math.round(130 * (1 - (0.5 * index) / 7)),
                borderRadius: "0 0 12px 12px",
                background:
                  "linear-gradient(90deg, #5a3a10, #b88a35 24%, #f2d58f 40%, #c89a42 56%, #7d5516 84%, #4d310c)",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Social card of the site: the marimba on the right, name and promise on the left, on the warm night of the dark
 * theme. Only flexbox, the layout subset the renderer supports.
 */
export function SocialCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "64px 80px",
        background:
          "radial-gradient(circle at 78% 45%, rgba(245, 158, 11, 0.28), rgba(245, 158, 11, 0) 55%), #1a120c",
        color: "#fbf3e6",
        fontFamily: TEXT,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "100%",
          maxWidth: 560,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ display: "flex", width: 72, height: 72 }}>
            <BrandMark size={72} radius={18} />
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: HEADING,
              fontWeight: 700,
              fontSize: 36,
            }}
          >
            {siteConfig.name}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontFamily: HEADING,
              fontWeight: 700,
              fontSize: 84,
              lineHeight: 1,
              letterSpacing: -2,
            }}
          >
            Marimba virtual
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 32,
              lineHeight: 1.3,
              color: "#e3d3bd",
            }}
          >
            {siteConfig.description}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 28,
            color: "#e3d3bd",
          }}
        >
          <div
            style={{
              display: "flex",
              width: 40,
              height: 6,
              borderRadius: 3,
              background: palette.primary,
            }}
          />
          {siteDomain}
        </div>
      </div>
      <CardMarimba />
    </div>
  );
}
