/**
 * Generates the extension's artwork with Nano Banana 2 through the Kie API.
 * Reads KIE_API_KEY from the environment. Writes PNGs to public/art and the toolbar icons to public/icon.
 *
 *   bun scripts/gen-assets.ts            # all assets
 *   bun scripts/gen-assets.ts logo welcome   # only these
 *   bun scripts/gen-assets.ts --reprocess    # redo resize/trim from assets-raw, no API call
 *
 * The key is only used here, on this machine. It never goes into the extension bundle.
 */
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { createLogger } from "../src/lib/log.ts";

const log = createLogger({ component: "gen-assets" });
const API = "https://api.kie.ai/api/v1/jobs";
const MODEL = "nano-banana-2";
const ROOT = join(import.meta.dir, "..");

const STYLE =
  "Flat editorial illustration, soft grain texture, limited palette of warm tangerine (#FF8A4C), muted plum, sage green and off-white, " +
  "gentle rounded shapes, no text, no letters, no logos, no UI, centred subject with generous empty space around it.";

type Asset = {
  readonly id: string;
  readonly prompt: string;
  readonly aspect: "1:1" | "4:3" | "16:9";
  /** Use the first illustration as a style reference so the set looks consistent. */
  readonly styleRef: boolean;
};

const ASSETS: readonly Asset[] = [
  {
    id: "empty-block",
    aspect: "4:3",
    styleRef: false,
    prompt: `${STYLE} A person lying on a small floating island of grass, reading a paperback book, relaxed, phone face down beside them. Solid flat background colour #1C1C1E filling the whole image.`,
  },
  {
    id: "empty-overview",
    aspect: "4:3",
    styleRef: true,
    prompt: `${STYLE} A friendly person placing a small wooden fence gate in front of a glowing browser window, calm and deliberate. Solid flat background colour #1C1C1E filling the whole image.`,
  },
  {
    id: "blocked",
    aspect: "4:3",
    styleRef: true,
    prompt: `${STYLE} A cosy desk lamp lighting an open notebook and a cup of tea, a closed laptop pushed aside, sense of focus and quiet. Solid flat background colour #121214 filling the whole image.`,
  },
  {
    id: "welcome",
    aspect: "16:9",
    styleRef: true,
    prompt: `${STYLE} A person pausing mid-step on a path, taking one deep breath, a small sun rising behind rolling hills. Solid flat background colour #1C1C1E filling the whole image.`,
  },
  {
    id: "logo",
    aspect: "1:1",
    styleRef: false,
    prompt:
      "App icon, flat vector style, a single bold tangerine (#FF8A4C) circle with a small off-white pause notch cut into its upper right like a clock hand stopped at one second, " +
      "centred on a deep charcoal (#1C1C1E) rounded square, no text, no gradients, crisp edges, high contrast, readable at 16 pixels.",
  },
];

const CreateSchema = z.object({ code: z.number(), msg: z.string(), data: z.object({ taskId: z.string() }).nullable() });
const RecordSchema = z.object({
  code: z.number(),
  msg: z.string(),
  data: z
    .object({
      state: z.string(),
      resultJson: z.string().nullable().optional(),
      failMsg: z.string().nullable().optional(),
    })
    .nullable(),
});
const ResultSchema = z.object({ resultUrls: z.array(z.string().url()).min(1) });

function apiKey(): string {
  const key = process.env["KIE_API_KEY"];
  if (!key) throw new Error("KIE_API_KEY is not set");
  return key;
}

async function createTask({ prompt, aspect, refs }: { prompt: string; aspect: string; refs: readonly string[] }): Promise<string> {
  const res = await fetch(`${API}/createTask`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: { prompt, image_input: refs, aspect_ratio: aspect, resolution: "1K", output_format: "png" } }),
  });
  const body = CreateSchema.parse(await res.json());
  if (body.code !== 200 || body.data === null) throw new Error(`createTask failed: ${body.code} ${body.msg}`);
  return body.data.taskId;
}

async function waitForResult(taskId: string): Promise<string> {
  for (let i = 0; i < 90; i++) {
    await Bun.sleep(4000);
    const res = await fetch(`${API}/recordInfo?taskId=${encodeURIComponent(taskId)}`, { headers: { Authorization: `Bearer ${apiKey()}` } });
    const body = RecordSchema.parse(await res.json());
    const state = body.data?.state ?? "unknown";
    if (state === "success") {
      const result = ResultSchema.parse(JSON.parse(body.data?.resultJson ?? "{}"));
      const url = result.resultUrls[0];
      if (!url) throw new Error("no result url");
      return url;
    }
    if (state === "fail") throw new Error(`task failed: ${body.data?.failMsg ?? "unknown"}`);
  }
  throw new Error(`task ${taskId} timed out`);
}

async function download({ url, path }: { url: string; path: string }): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await Bun.write(path, buf);
  return buf;
}

async function writeIcons(source: Buffer): Promise<void> {
  await mkdir(join(ROOT, "public", "icon"), { recursive: true });
  // The model pads the icon with a white margin; trim it so the rounded square fills the icon.
  const cut = await sharp(source).trim({ threshold: 40 }).resize(1024, 1024, { fit: "fill" }).png().toBuffer();
  // Then mask the rounded-square corners to transparent so no white shows on dark toolbars.
  const mask = Buffer.from(`<svg width="1024" height="1024"><rect width="1024" height="1024" rx="200" fill="#fff"/></svg>`);
  const trimmed = await sharp(cut).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  for (const size of [16, 32, 48, 96, 128]) {
    await sharp(trimmed).resize(size, size).png().toFile(join(ROOT, "public", "icon", `${size}.png`));
  }
  await sharp(trimmed).resize(256, 256).png().toFile(join(ROOT, "public", "art", "logo.png"));
}

async function processRaw({ id, raw }: { id: string; raw: Buffer }): Promise<void> {
  if (id === "logo") {
    await writeIcons(raw);
    return;
  }
  await sharp(raw).resize({ width: 960, withoutEnlargement: true }).webp({ quality: 86 }).toFile(join(ROOT, "public", "art", `${id}.webp`));
}

async function main(): Promise<void> {
  const reprocess = process.argv.includes("--reprocess");
  const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (reprocess) {
    await mkdir(join(ROOT, "public", "art"), { recursive: true });
    for (const asset of ASSETS) {
      if (only.length > 0 && !only.includes(asset.id)) continue;
      const file = Bun.file(join(ROOT, "assets-raw", `${asset.id}.png`));
      if (!(await file.exists())) continue;
      await processRaw({ id: asset.id, raw: Buffer.from(await file.arrayBuffer()) });
      log.info({ msg: "asset.reprocessed", fields: { id: asset.id } });
    }
    return;
  }
  await mkdir(join(ROOT, "public", "art"), { recursive: true });
  await mkdir(join(ROOT, "assets-raw"), { recursive: true });
  let styleRefUrl: string | null = null;
  for (const asset of ASSETS) {
    if (only.length > 0 && !only.includes(asset.id)) continue;
    const refs = asset.styleRef && styleRefUrl ? [styleRefUrl] : [];
    log.info({ msg: "asset.start", fields: { id: asset.id, refs: refs.length } });
    const taskId = await createTask({ prompt: asset.prompt, aspect: asset.aspect, refs });
    const url = await waitForResult(taskId);
    const raw = await download({ url, path: join(ROOT, "assets-raw", `${asset.id}.png`) });
    if (!asset.styleRef && asset.id !== "logo") styleRefUrl = url;
    await processRaw({ id: asset.id, raw });
    log.info({ msg: "asset.done", fields: { id: asset.id } });
  }
}

main().catch((error: unknown) => {
  log.error({ msg: "gen-assets.failed", fields: { error: String(error) } });
  process.exit(1);
});
