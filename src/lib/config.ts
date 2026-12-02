/** Reads every site with its settings in one storage call. Shared by background, dashboard and popup. */
import { browser } from "wxt/browser";
import { z } from "zod";
import type { Host, MatchRule } from "./host.ts";
import { DEFAULT_SITE_SETTINGS, SiteSchema, SiteSettingsSchema, type Site, type SiteSettings } from "./schemas.ts";

export type SiteRule = Site & SiteSettings & MatchRule;

export async function loadSiteRules(): Promise<readonly SiteRule[]> {
  const all: Record<string, unknown> = await browser.storage.sync.get(null);
  const sites = z.array(SiteSchema).safeParse(all["sites"]);
  if (!sites.success) return [];
  return sites.data.map((site) => {
    const parsed = SiteSettingsSchema.safeParse(all[`site:${site.host}`]);
    const settings: SiteSettings = parsed.success ? parsed.data : DEFAULT_SITE_SETTINGS;
    return { ...site, ...settings };
  });
}

export function ruleFor({ rules, host }: { rules: readonly SiteRule[]; host: Host }): SiteRule | null {
  return rules.find((r) => r.host === host) ?? null;
}
