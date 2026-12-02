/**
 * README banner variants for Second Thought with a "SPONSORED BY Prompt Bank" section, via Nano Banana 2.
 *
 *   infisical run --projectId <jondoescoding> --env dev --path / -- bun scripts/gen-banner.ts
 *
 * Writes docs/banner/banner-{calm,product,split}.png. Reference images come from the public repo.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { createLogger } from "../src/lib/log.ts";
import { createTask, download, waitForResult } from "./lib/kie.ts";

const log = createLogger({ component: "gen-banner" });
const ROOT = join(import.meta.dir, "..");
const RAW = "https://raw.githubusercontent.com/jondoescoding/second-thought/main/docs/brand";
const REFS = [`${RAW}/second-thought-logo.png`, `${RAW}/prompt-bank-mark-yellow.png`];

const COMMON =
  "Wide GitHub README banner. Exact text, spelled exactly, crisp and legible: the headline \"Second Thought\" and the tagline \"A mindful pause before distracting websites.\" " +
  "Second Thought brand: deep charcoal #1C1C1E background, warm tangerine #FF8A4C accent, off-white text, a friendly tangerine pebble-shaped blob mascot with two small dark vertical oval eyes (from the first reference image's colour). " +
  "A clearly separated sponsor section containing the small caps label \"SPONSORED BY\" and the Prompt Bank segmented PB mark from the second reference image in Signal Yellow #FFFF00 on pure black, with the wordmark \"Prompt Bank\" in white. " +
  "No other text, no extra logos, no blue or purple, no gradients on the Prompt Bank section, clean modern editorial layout, generous margins.";

const VARIANTS = [
  {
    id: "calm",
    prompt: `${COMMON} Layout: mascot on the left inside soft concentric breathing rings, headline and tagline centred-left, the sponsor section as a slim black bar along the bottom edge with a thin yellow top rule.`,
  },
  {
    id: "product",
    prompt: `${COMMON} Layout: on the right a floating browser window showing a calm full-screen pause page with the mascot and two buttons; headline and tagline on the left; the sponsor section as a black rounded badge in the top-right corner.`,
  },
  {
    id: "split",
    prompt: `${COMMON} Layout: two panels side by side. Left two-thirds charcoal with mascot, headline and tagline. Right third a solid black panel with light halftone texture in yellow holding the sponsor section large and centred.`,
  },
] as const;

async function main(): Promise<void> {
  const out = join(ROOT, "docs", "banner");
  await mkdir(out, { recursive: true });
  const only = process.argv.slice(2);
  await Promise.all(
    VARIANTS.filter((v) => only.length === 0 || only.includes(v.id)).map(async (v) => {
      log.info({ msg: "banner.start", fields: { id: v.id } });
      const taskId = await createTask({ prompt: v.prompt, aspect: "21:9", refs: REFS, resolution: "2K" });
      const url = await waitForResult(taskId);
      const raw = await download(url);
      await writeFile(join(out, `banner-${v.id}.png`), await sharp(raw).resize({ width: 1600, withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer());
      log.info({ msg: "banner.done", fields: { id: v.id } });
    }),
  );
}

main().catch((error: unknown) => {
  log.error({ msg: "gen-banner.failed", fields: { error: String(error) } });
  process.exit(1);
});
