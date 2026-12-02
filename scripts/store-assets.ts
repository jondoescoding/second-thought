/**
 * Store listing assets for Chrome Web Store and Edge Add-ons, written to store/.
 * Run after `bun run e2e` so .verify/ holds fresh screenshots.
 *
 *   bun scripts/store-assets.ts
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { createLogger } from "../src/lib/log.ts";

const log = createLogger({ component: "store-assets" });
const ROOT = join(import.meta.dir, "..");
const OUT = join(ROOT, "store");
const BG = "#1c1c1e";
const ACCENT = "#ff8a4c";

const SCREENS = [
  { from: "06-intervention-choices", to: "1-intervention", caption: "A calm pause before the sites you pick" },
  { from: "12-reintervention-picker", to: "2-time-picker", caption: "Choose how long you need, get asked again when it’s up" },
  { from: "17-blocked-screen", to: "3-blocked", caption: "Block sites now or on a schedule, strict if you want" },
  { from: "08-overview-time-saved", to: "4-overview", caption: "See the time you saved on every site" },
  { from: "20-customize", to: "5-customize", caption: "Breathing, minimal or typing challenges" },
] as const;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Screenshot shrunk into a 1280×800 frame with a caption strip on top. */
async function screenshot({ from, to, caption }: { from: string; to: string; caption: string }): Promise<void> {
  const shot = await sharp(join(ROOT, ".verify", `${from}.png`)).resize({ width: 1120, height: 680, fit: "inside" }).png().toBuffer();
  const meta = await sharp(shot).metadata();
  const w = meta.width ?? 1120;
  const h = meta.height ?? 680;
  const svg = `<svg width="1280" height="800" xmlns="http://www.w3.org/2000/svg"><rect width="1280" height="800" fill="${BG}"/>
    <text x="640" y="70" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="34" font-weight="700" fill="#f5f5f7">${esc(caption)}</text>
    <rect x="${640 - w / 2 - 2}" y="${104 - 2}" width="${w + 4}" height="${h + 4}" rx="16" fill="${ACCENT}" fill-opacity="0.35"/></svg>`;
  const rounded = await sharp(shot)
    .composite([{ input: Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="14" fill="#fff"/></svg>`), blend: "dest-in" }])
    .png()
    .toBuffer();
  await sharp(Buffer.from(svg))
    .composite([{ input: rounded, left: Math.round(640 - w / 2), top: 104 }])
    .png()
    .toFile(join(OUT, `screenshot-${to}.png`));
}

async function tile({ width, height, name, title, sub }: { width: number; height: number; name: string; title: number; sub: number }): Promise<void> {
  const logoSize = Math.round(height * 0.5);
  const logo = await sharp(join(ROOT, "public", "art", "logo.png")).resize(logoSize, logoSize).png().toBuffer();
  const textX = Math.round(height * 0.18 + logoSize + height * 0.12);
  const svg = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${width}" height="${height}" fill="${BG}"/>
    <circle cx="${height * 0.18 + logoSize / 2}" cy="${height / 2}" r="${logoSize * 0.78}" fill="${ACCENT}" fill-opacity="0.10"/>
    <text x="${textX}" y="${height / 2 - sub * 0.2}" font-family="Segoe UI, Inter, sans-serif" font-size="${title}" font-weight="800" fill="#f5f5f7">Second Thought</text>
    <text x="${textX}" y="${height / 2 + sub * 1.4}" font-family="Segoe UI, Inter, sans-serif" font-size="${sub}" fill="#a1a1a6">A mindful pause before distracting websites.</text></svg>`;
  await sharp(Buffer.from(svg))
    .composite([{ input: logo, left: Math.round(height * 0.18), top: Math.round((height - logoSize) / 2) }])
    .png()
    .toFile(join(OUT, `${name}.png`));
}

/** 440×280 is too narrow for a side-by-side layout, so the logo sits above the text. */
async function smallTile(): Promise<void> {
  const logo = await sharp(join(ROOT, "public", "art", "logo.png")).resize(104, 104).png().toBuffer();
  const svg = `<svg width="440" height="280" xmlns="http://www.w3.org/2000/svg"><rect width="440" height="280" fill="${BG}"/>
    <circle cx="220" cy="84" r="78" fill="${ACCENT}" fill-opacity="0.10"/>
    <text x="220" y="200" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="36" font-weight="800" fill="#f5f5f7">Second Thought</text>
    <text x="220" y="234" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="16" fill="#a1a1a6">A mindful pause before distracting websites.</text></svg>`;
  await sharp(Buffer.from(svg))
    .composite([{ input: logo, left: 168, top: 32 }])
    .png()
    .toFile(join(OUT, "promo-small-440x280.png"));
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  for (const s of SCREENS) await screenshot(s);
  await smallTile();
  await tile({ width: 1400, height: 560, name: "promo-marquee-1400x560", title: 84, sub: 32 });
  await sharp(join(ROOT, "public", "art", "logo.png")).resize(300, 300).png().toFile(join(OUT, "logo-300x300.png"));
  await sharp(join(ROOT, "public", "art", "logo.png")).resize(128, 128).png().toFile(join(OUT, "icon-128x128.png"));
  log.info({ msg: "store-assets.done", fields: { out: OUT } });
}

main().catch((error: unknown) => {
  log.error({ msg: "store-assets.failed", fields: { error: String(error) } });
  process.exit(1);
});
