/**
 * End-to-end check: loads the e2e build into Chromium, drives every flow like a person would,
 * asserts what the page shows, and saves screenshots to .verify/.
 *
 *   bun run build:e2e && node scripts/e2e.ts           # full run (includes a 65 s re-intervention wait)
 *   node scripts/e2e.ts --quick                        # skip the re-intervention wait
 *
 * Runs under Node, not Bun: Playwright talks to Chromium over a pipe that Bun does not support on Windows.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type BrowserContext, type Page, type Worker } from "playwright-core";
import { createLogger } from "../src/lib/log.ts";

const log = createLogger({ component: "e2e" });
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXT = join(ROOT, ".output", "chrome-mv3-e2e");
const SHOTS = join(ROOT, ".verify");
const PORT = 4599;
const SITE = `http://localhost:${PORT}`;
const QUICK = process.argv.includes("--quick");

type Result = { readonly step: string; readonly ok: boolean; readonly detail: string };
const results: Result[] = [];

async function step(name: string, fn: () => Promise<string | void>): Promise<void> {
  try {
    const detail = (await fn()) ?? "";
    results.push({ step: name, ok: true, detail });
    log.info({ msg: "step.pass", fields: { step: name, detail } });
  } catch (error) {
    results.push({ step: name, ok: false, detail: String(error).slice(0, 300) });
    log.error({ msg: "step.fail", fields: { step: name, error: String(error) } });
  }
}

function expect(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function shot(page: Page, name: string): Promise<void> {
  // Let entrance transitions finish so the picture shows the settled screen.
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

function startSite(): { stop: () => void } {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Endless Feed</title></head><body style="font-family:sans-serif;background:#fff;margin:0">
    <header style="background:#1d9bf0;color:#fff;padding:16px;font-size:22px">Endless Feed</header>
    ${Array.from({ length: 30 }, (_, i) => `<article style="padding:18px;border-bottom:1px solid #eee">Post #${i + 1} – something you did not need to read.</article>`).join("")}
    </body></html>`;
  const server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
  }).listen(PORT);
  return { stop: () => server.close() };
}

async function launch(): Promise<{ ctx: BrowserContext; sw: Worker; extId: string }> {
  const userDataDir = join(ROOT, ".verify", "profile");
  await rm(userDataDir, { recursive: true, force: true });
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    viewport: { width: 1280, height: 820 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const extId = new URL(sw.url()).host;
  return { ctx, sw, extId };
}

/* Expressions run inside the extension's service worker, where `chrome` exists. */
async function setStorage({ sw, area, items }: { sw: Worker; area: "sync" | "local"; items: Record<string, unknown> }): Promise<void> {
  await sw.evaluate(`chrome.storage.${area}.set(${JSON.stringify(items)})`);
}

async function getStorage({ sw, area, key }: { sw: Worker; area: "sync" | "local"; key: string }): Promise<unknown> {
  return sw.evaluate(`chrome.storage.${area}.get(${JSON.stringify(key)}).then((r) => r[${JSON.stringify(key)}])`);
}

const overlay = (page: Page) => page.locator("second-thought-overlay");

async function openTarget(ctx: BrowserContext): Promise<Page> {
  const page = await ctx.newPage();
  await page.goto(`${SITE}/home`);
  return page;
}

async function main(): Promise<void> {
  await mkdir(SHOTS, { recursive: true });
  const site = startSite();
  const { ctx, sw, extId } = await launch();
  const dash = `chrome-extension://${extId}/options.html`;
  log.info({ msg: "launched", fields: { extId } });

  // Close the welcome tab the install opens.
  for (const p of ctx.pages()) if (p.url().includes("options.html")) await p.close();

  await step("dashboard: empty overview", async () => {
    const page = await ctx.newPage();
    await page.goto(`${dash}#/overview`);
    await page.getByText("Add your first website").waitFor();
    await shot(page, "01-overview-empty");
    await page.close();
  });

  await step("dashboard: add site through search + customize modal", async () => {
    const page = await ctx.newPage();
    await page.goto(`${dash}#/overview`);
    await page.getByLabel("Enter website to add").fill("localhost");
    await page.getByRole("option").first().waitFor();
    await shot(page, "02-search");
    await page.keyboard.press("Enter");
    await page.getByText("Visiting Localhost will now be interrupted").waitFor();
    await shot(page, "03-customize-modal");
    await page.getByRole("button", { name: "Confirm" }).click();
    await page.getByText("Time saved").first().waitFor();
    await shot(page, "04-overview-with-site");
    const sites = await getStorage({ sw, area: "sync", key: "sites" });
    expect(JSON.stringify(sites).includes('"host":"localhost"'), "site not stored");
    await page.close();
    return "stored in chrome.storage.sync";
  });

  await step("intervention: basic breath, then continue", async () => {
    const page = await openTarget(ctx);
    const o = overlay(page);
    await o.getByText("It’s time to take a deep breath…").waitFor({ timeout: 8000 });
    await page.waitForTimeout(1500);
    await shot(page, "05-intervention-breathing");
    await o.getByRole("button", { name: "Continue to Localhost" }).waitFor({ state: "visible" });
    await page.waitForTimeout(7000);
    await shot(page, "06-intervention-choices");
    await o.getByRole("button", { name: "Continue to Localhost" }).click();
    await page.waitForTimeout(500);
    expect((await o.getByRole("dialog").count()) === 0, "overlay still visible after continue");
    await shot(page, "07-page-after-continue");
    const allowance = await getStorage({ sw, area: "local", key: "allowance:localhost" });
    expect(JSON.stringify(allowance) === '{"kind":"active"}', `allowance ${JSON.stringify(allowance)}`);
    await page.close();
    return "allowance:localhost = active";
  });

  await step("intentional switching: leaving with 'allow once' revokes", async () => {
    const other = await ctx.newPage();
    await other.goto("about:blank");
    await other.bringToFront();
    await other.goto(`data:text/html,<h1>elsewhere</h1>`);
    await other.waitForTimeout(800);
    const page = await openTarget(ctx);
    await overlay(page).getByText("It’s time to take a deep breath…").waitFor({ timeout: 8000 });
    await page.close();
    await other.close();
    return "intervention shown again after switching away";
  });

  await step("prevent: 'I don’t want to open' closes the tab and counts", async () => {
    const page = await openTarget(ctx);
    const o = overlay(page);
    await o.getByRole("button", { name: "I don’t want to open Localhost" }).waitFor({ timeout: 8000 });
    await page.waitForTimeout(6500);
    const closed = page.waitForEvent("close", { timeout: 5000 });
    // The click closes the tab, so Playwright's post-click wait would see a closed target.
    await o
      .getByRole("button", { name: "I don’t want to open Localhost" })
      .click({ noWaitAfter: true })
      .catch(() => undefined);
    await closed;
    await new Promise((r) => setTimeout(r, 300));
    const stats = JSON.stringify(await getStorage({ sw, area: "local", key: "stats:localhost" }));
    expect(stats.includes('"prevented"'), `no prevented attempt: ${stats}`);
    return "tab closed, attempt outcome = prevented";
  });

  await step("dashboard: card shows time saved + site detail", async () => {
    const page = await ctx.newPage();
    await page.goto(`${dash}#/overview`);
    await page.getByText("3 mins").first().waitFor();
    await shot(page, "08-overview-time-saved");
    await page.goto(`${dash}#/site/localhost`);
    await page.getByText("When should the intervention occur?").waitFor();
    await shot(page, "09-site-detail");
    await page.close();
  });

  await step("type random text intervention", async () => {
    await setStorage({ sw, area: "sync", items: { interventions: { enabled: ["typeRandomText"], durationSeconds: 6, phrase: "", textLength: 8, charset: "alphabetLowerCase" } } });
    const page = await openTarget(ctx);
    const o = overlay(page);
    await o.getByText("Type text to continue to Localhost:").waitFor({ timeout: 8000 });
    await o.getByLabel("Type the text").fill("wrongtxt");
    await o.getByLabel("Type the text").press("Enter");
    await o.getByText("Oops, you made a mistake. Try again!").waitFor();
    await shot(page, "10-type-random-text-mistake");
    const target = (await o.locator("[aria-label^='Text to type: ']").getAttribute("aria-label"))?.replace("Text to type: ", "") ?? "";
    await o.getByLabel("Type the text").fill(target);
    await o.getByLabel("Type the text").press("Enter");
    await o.getByText("You will now continue to Localhost.").waitFor();
    await page.close();
    return `typed "${target}" correctly`;
  });

  await step("always ask: time picker first", async () => {
    await setStorage({ sw, area: "sync", items: { interventions: { enabled: ["basicBreath"], durationSeconds: 3, phrase: "", textLength: 8, charset: "alphabetLowerCase" } } });
    await setStorage({ sw, area: "sync", items: { "site:localhost": { interventionEnabled: true, timing: { kind: "alwaysAsk", maxMinutes: null }, durationOverride: null, associatedDomains: [], excludedSubdomains: [], excludedPaths: [] } } });
    await setStorage({ sw, area: "local", items: { "allowance:localhost": { kind: "none" } } });
    const page = await openTarget(ctx);
    await overlay(page).getByText("How much time do you need on Localhost?").waitFor({ timeout: 8000 });
    await shot(page, "11-always-ask");
    await page.close();
  });

  if (!QUICK) {
    await step("re-intervention: 1 minute later the reminder appears", async () => {
      await setStorage({ sw, area: "sync", items: { "site:localhost": { interventionEnabled: true, timing: { kind: "immediately" }, durationOverride: null, associatedDomains: [], excludedSubdomains: [], excludedPaths: [] } } });
      await setStorage({ sw, area: "sync", items: { reIntervention: { enabledFor: ["localhost"], allowNoLimit: false, maxMinutes: 15 } } });
      await setStorage({ sw, area: "local", items: { "allowance:localhost": { kind: "none" } } });
      const page = await openTarget(ctx);
      const o = overlay(page);
      await o.getByRole("button", { name: "Continue to Localhost" }).waitFor({ timeout: 8000 });
      await page.waitForTimeout(3500);
      await o.getByRole("button", { name: "Continue to Localhost" }).click();
      await o.getByText("How much time do you need on Localhost?").waitFor();
      await o.getByLabel("Minutes").fill("1");
      await shot(page, "12-reintervention-picker");
      await o.getByRole("button", { name: "Continue to Localhost" }).click();
      await page.waitForTimeout(400);
      expect((await o.getByRole("dialog").count()) === 0, "overlay still visible");
      await o.getByText("Do you still need Localhost?").waitFor({ timeout: 75_000 });
      await shot(page, "13-reintervention-reminder");
      await page.close();
      return "reminder fired after ~60 s";
    });
  }

  await step("block: once block shows blocked screen, leave early via intervention", async () => {
    await setStorage({ sw, area: "sync", items: { reIntervention: { enabledFor: [], allowNoLimit: false, maxMinutes: 15 } } });
    const page = await ctx.newPage();
    await page.goto(`${dash}#/block`);
    await page.getByText("Block distracting websites", { exact: true }).waitFor();
    await shot(page, "14-block-empty");
    await page.getByRole("button", { name: "Add block" }).click();
    await page.getByLabel("Block name").fill("Deep work");
    await shot(page, "15-block-editor");
    await page.getByRole("button", { name: "Start now" }).click();
    await page.getByText("Deep work").first().waitFor();
    await page.waitForTimeout(500);
    await shot(page, "16-block-active");
    await page.close();

    const target = await openTarget(ctx);
    const o = overlay(target);
    await o.getByText("You have currently blocked Localhost.").waitFor({ timeout: 8000 });
    await shot(target, "17-blocked-screen");
    await o.getByRole("button", { name: "Leave Deep work" }).click();
    await o.getByText("Do you really need Localhost right now?").waitFor();
    await target.waitForTimeout(3600);
    await o.getByRole("button", { name: "Leave Deep work" }).click();
    await o.getByText("How long do you want to leave Deep work for?").waitFor();
    await shot(target, "18-leave-block-prompt");
    await o.getByRole("button", { name: /Leave for/ }).click();
    await target.waitForTimeout(1500);
    const pauses = JSON.stringify(await getStorage({ sw, area: "local", key: "blockPauses" }));
    expect(pauses.includes("until"), `no pause stored: ${pauses}`);
    await target.close();
    return "pause stored in blockPauses";
  });

  await step("block: strict mode has no way out", async () => {
    const blocks = await getStorage({ sw, area: "sync", key: "blocks" });
    const first: unknown = Array.isArray(blocks) ? blocks[0] : undefined;
    if (typeof first !== "object" || first === null) throw new Error("no block");
    await setStorage({ sw, area: "sync", items: { blocks: [{ ...first, strict: true }] } });
    await setStorage({ sw, area: "local", items: { blockPauses: [] } });
    const target = await openTarget(ctx);
    const o = overlay(target);
    await o.getByText("strict mode is enabled").waitFor({ timeout: 8000 });
    expect((await o.getByRole("button", { name: /^Leave/ }).count()) === 0, "leave button present in strict mode");
    await shot(target, "19-blocked-strict");
    await target.close();
  });

  await step("customize page + preview", async () => {
    const page = await ctx.newPage();
    await page.goto(`${dash}#/customize`);
    await page.getByText("Intervention type").waitFor();
    await shot(page, "20-customize");
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(300);
    await shot(page, "21-customize-reintervention");
    await page.getByRole("button", { name: "Show preview of Basic Breath" }).click();
    await page.getByRole("button", { name: "Exit Demo" }).waitFor();
    await page.waitForTimeout(1200);
    await shot(page, "22-preview");
    await page.close();
  });

  await step("popup", async () => {
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 340, height: 260 });
    await page.goto(`chrome-extension://${extId}/popup.html`);
    await page.getByText("Open dashboard").waitFor();
    await shot(page, "23-popup");
    await page.close();
  });

  await ctx.close();
  site.stop();
  const failed = results.filter((r) => !r.ok);
  log.info({ msg: "summary", fields: { passed: results.length - failed.length, failed: failed.length } });
  await writeFile(join(SHOTS, "results.json"), JSON.stringify(results, null, 2));
  process.exit(failed.length > 0 ? 1 : 0);
}

main().catch((error: unknown) => {
  log.error({ msg: "e2e.crashed", fields: { error: String(error) } });
  process.exit(1);
});
