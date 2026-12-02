/**
 * Typed access to chrome.storage. Settings live in `sync` (they follow the Edge profile),
 * runtime state and stats live in `local`. Every read goes through a zod schema.
 */
import { browser } from "wxt/browser";
import { z } from "zod";
import type { Host } from "./host.ts";
import {
  AllowanceSchema,
  BlockPauseSchema,
  BlockSchema,
  BlockSessionSchema,
  DEFAULT_INTERVENTION_CONFIG,
  DEFAULT_OPTIONS,
  DEFAULT_RE_INTERVENTION,
  DEFAULT_SITE_SETTINGS,
  InterventionConfigSchema,
  OptionsSchema,
  ReInterventionSchema,
  SiteSchema,
  SiteSettingsSchema,
  SiteStatsSchema,
  type Allowance,
  type Block,
  type BlockPause,
  type BlockSession,
  type InterventionConfig,
  type Options,
  type ReIntervention,
  type Site,
  type SiteSettings,
  type SiteStats,
} from "./schemas.ts";

type Area = "sync" | "local";

export type Slot<T> = {
  readonly area: Area;
  readonly key: string;
  readonly schema: z.ZodType<T>;
  readonly fallback: T;
};

function slot<T>(area: Area, key: string, schema: z.ZodType<T>, fallback: T): Slot<T> {
  return { area, key, schema, fallback };
}

export const slots = {
  sites: slot<readonly Site[]>("sync", "sites", z.array(SiteSchema), []),
  interventions: slot<InterventionConfig>("sync", "interventions", InterventionConfigSchema, DEFAULT_INTERVENTION_CONFIG),
  options: slot<Options>("sync", "options", OptionsSchema, DEFAULT_OPTIONS),
  reIntervention: slot<ReIntervention>("sync", "reIntervention", ReInterventionSchema, DEFAULT_RE_INTERVENTION),
  blocks: slot<readonly Block[]>("sync", "blocks", z.array(BlockSchema), []),
  privateCalloutDismissed: slot<boolean>("sync", "privateCalloutDismissed", z.boolean(), false),
  sessions: slot<readonly BlockSession[]>("local", "blockSessions", z.array(BlockSessionSchema), []),
  pauses: slot<readonly BlockPause[]>("local", "blockPauses", z.array(BlockPauseSchema), []),
  pendingReminders: slot<readonly Host[]>("local", "pendingReminders", z.array(z.string().brand<"Host">()), []),
} as const;

export const siteSettingsSlot = (host: Host): Slot<SiteSettings> => slot("sync", `site:${host}`, SiteSettingsSchema, DEFAULT_SITE_SETTINGS);
export const allowanceSlot = (host: Host): Slot<Allowance> => slot("local", `allowance:${host}`, AllowanceSchema, { kind: "none" });
export const statsSlot = (host: Host): Slot<SiteStats> => slot("local", `stats:${host}`, SiteStatsSchema, { attempts: [] });
export const delayStartSlot = (host: Host): Slot<number | null> => slot("local", `delayStart:${host}`, z.number().nullable(), null);

export async function read<T>(s: Slot<T>): Promise<T> {
  const raw: Record<string, unknown> = await browser.storage[s.area].get(s.key);
  const value = raw[s.key];
  if (value === undefined) return s.fallback;
  const parsed = s.schema.safeParse(value);
  return parsed.success ? parsed.data : s.fallback;
}

export async function write<T>(s: Slot<T>, value: T): Promise<void> {
  await browser.storage[s.area].set({ [s.key]: value });
}

export async function update<T>(s: Slot<T>, fn: (current: T) => T): Promise<T> {
  const next = fn(await read(s));
  await write(s, next);
  return next;
}

export async function remove(s: Slot<unknown>): Promise<void> {
  await browser.storage[s.area].remove(s.key);
}

/** Calls `fn` whenever any of the given slots change. Returns an unsubscribe function. */
export function watch(keys: readonly Slot<unknown>[], fn: () => void): () => void {
  const wanted = new Set(keys.map((k) => `${k.area}:${k.key}`));
  const prefixMatch = keys.length === 0;
  const listener = (changes: Record<string, unknown>, area: string): void => {
    if (prefixMatch || Object.keys(changes).some((key) => wanted.has(`${area}:${key}`))) fn();
  };
  browser.storage.onChanged.addListener(listener);
  return () => browser.storage.onChanged.removeListener(listener);
}
