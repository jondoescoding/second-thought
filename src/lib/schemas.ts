import { z } from "zod";
import { HostSchema } from "./host.ts";

/* ----------------------------------------------------------------- settings (chrome.storage.sync) */

export const SiteSchema = z.object({
  host: HostSchema,
  name: z.string().min(1),
  addedAt: z.number(),
});
export type Site = z.infer<typeof SiteSchema>;

export const TimingSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("immediately") }),
  z.object({ kind: z.literal("delayed"), delayMinutes: z.number().int().min(1).max(15) }),
  z.object({ kind: z.literal("alwaysAsk"), maxMinutes: z.number().int().min(0).nullable() }),
]);
export type Timing = z.infer<typeof TimingSchema>;
export type TimingKind = Timing["kind"];

export const SiteSettingsSchema = z.object({
  interventionEnabled: z.boolean(),
  timing: TimingSchema,
  /** Seconds. null = use the global intervention duration. */
  durationOverride: z.number().int().positive().nullable(),
  associatedDomains: z.array(z.string()),
  excludedSubdomains: z.array(z.string()),
  excludedPaths: z.array(z.string()),
});
export type SiteSettings = z.infer<typeof SiteSettingsSchema>;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  interventionEnabled: true,
  timing: { kind: "immediately" },
  durationOverride: null,
  associatedDomains: [],
  excludedSubdomains: [],
  excludedPaths: [],
};

export const INTERVENTION_TYPES = ["basicBreath", "minimalBreath", "typeRandomText"] as const;
export const InterventionTypeSchema = z.enum(INTERVENTION_TYPES);
export type InterventionType = z.infer<typeof InterventionTypeSchema>;

export const DURATION_OPTIONS = [
  { id: "quick", seconds: 3 },
  { id: "medium", seconds: 6 },
  { id: "regular", seconds: 10 },
  { id: "long", seconds: 20 },
  { id: "pro", seconds: 40 },
  { id: "extreme", seconds: 80 },
  { id: "ultra", seconds: 120 },
] as const;

export const TEXT_LENGTH_OPTIONS = [
  { id: "short", length: 5 },
  { id: "medium", length: 8 },
  { id: "regular", length: 12 },
  { id: "long", length: 20 },
] as const;

export const CHARSETS = ["alphabetLowerCase", "alphabetMixedCase", "alphaNumeric", "alphaNumericSpecial"] as const;
export const CharsetSchema = z.enum(CHARSETS);
export type Charset = z.infer<typeof CharsetSchema>;

export const InterventionConfigSchema = z.object({
  enabled: z.array(InterventionTypeSchema).min(1),
  durationSeconds: z.number().int().positive(),
  phrase: z.string(),
  textLength: z.number().int().positive(),
  charset: CharsetSchema,
});
export type InterventionConfig = z.infer<typeof InterventionConfigSchema>;

export const DEFAULT_PHRASE = "It’s time to take a deep breath…";

export const DEFAULT_INTERVENTION_CONFIG: InterventionConfig = {
  enabled: ["basicBreath"],
  durationSeconds: 6,
  phrase: DEFAULT_PHRASE,
  textLength: 8,
  charset: "alphabetLowerCase",
};

/** Seconds a person may leave a site and come back without a new intervention. null = once. */
export const SWITCH_TIMEOUT_OPTIONS = [null, 60, 180, 300, 600] as const;

export const OptionsSchema = z.object({
  switchTimeoutSeconds: z.number().int().positive().nullable(),
  closeTabOnExit: z.boolean(),
});
export type Options = z.infer<typeof OptionsSchema>;
export const DEFAULT_OPTIONS: Options = { switchTimeoutSeconds: null, closeTabOnExit: false };

/** Minutes. 0 = "No limit". */
export const MAX_INTERVAL_OPTIONS = [5, 10, 15, 30, 45, 0] as const;

export const ReInterventionSchema = z.object({
  enabledFor: z.array(HostSchema),
  allowNoLimit: z.boolean(),
  maxMinutes: z.number().int().min(0),
});
export type ReIntervention = z.infer<typeof ReInterventionSchema>;
export const DEFAULT_RE_INTERVENTION: ReIntervention = { enabledFor: [], allowNoLimit: false, maxMinutes: 15 };

export const BLOCK_ICONS = ["calendar", "moon", "sun", "book", "briefcase", "coffee", "dumbbell", "leaf"] as const;
export const BlockIconSchema = z.enum(BLOCK_ICONS);
export type BlockIcon = z.infer<typeof BlockIconSchema>;

export const BlockScheduleSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("recurring"),
    /** 0 = Sunday … 6 = Saturday */
    days: z.array(z.number().int().min(0).max(6)),
    /** Minutes after midnight. start === end means all day. end < start crosses midnight. */
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(0).max(1439),
  }),
  /** A manual session started with "Start now". durationMinutes null = no limit. */
  z.object({ kind: z.literal("once"), durationMinutes: z.number().int().positive().nullable() }),
]);
export type BlockSchedule = z.infer<typeof BlockScheduleSchema>;

export const BlockIdSchema = z.string().min(1).brand<"BlockId">();
export type BlockId = z.infer<typeof BlockIdSchema>;

export const BlockSchema = z.object({
  id: BlockIdSchema,
  name: z.string().min(1),
  icon: BlockIconSchema,
  hosts: z.array(HostSchema),
  /** Strict = no way to leave while active. */
  strict: z.boolean(),
  schedule: BlockScheduleSchema,
});
export type Block = z.infer<typeof BlockSchema>;

/* ----------------------------------------------------------------- runtime (chrome.storage.local) */

export const AllowanceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("active") }),
  z.object({ kind: z.literal("away"), deadline: z.number() }),
]);
export type Allowance = z.infer<typeof AllowanceSchema>;

export const AttemptSchema = z.object({
  /** epoch ms */
  ts: z.number(),
  outcome: z.enum(["pending", "prevented", "continued"]),
});
export type Attempt = z.infer<typeof AttemptSchema>;

export const SiteStatsSchema = z.object({ attempts: z.array(AttemptSchema) });
export type SiteStats = z.infer<typeof SiteStatsSchema>;

/** A started "once" block. */
export const BlockSessionSchema = z.object({
  blockId: BlockIdSchema,
  startedAt: z.number(),
  endsAt: z.number().nullable(),
});
export type BlockSession = z.infer<typeof BlockSessionSchema>;

/** "Leave block early" for a while. */
export const BlockPauseSchema = z.object({ blockId: BlockIdSchema, until: z.number() });
export type BlockPause = z.infer<typeof BlockPauseSchema>;
