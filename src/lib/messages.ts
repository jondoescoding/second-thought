/** Messages between the background worker and the page overlay. Parsed with zod on arrival. */
import { z } from "zod";
import { HostSchema } from "./host.ts";
import { BlockIdSchema, InterventionConfigSchema, InterventionTypeSchema } from "./schemas.ts";

const SiteRefSchema = z.object({ host: HostSchema, name: z.string() });
export type SiteRef = z.infer<typeof SiteRefSchema>;

const ActiveBlockSchema = z.object({
  blockId: BlockIdSchema,
  name: z.string(),
  strict: z.boolean(),
  endsAt: z.number().nullable(),
});

export const PromptKindSchema = z.enum(["none", "reIntervention", "initial"]);

/** background → overlay */
export const ToPageSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("showIntervention"),
    site: SiteRefSchema,
    attemptTs: z.number(),
    prompt: PromptKindSchema,
    interventionType: InterventionTypeSchema,
    config: InterventionConfigSchema,
    maxMinutes: z.number(),
    allowNoLimit: z.boolean(),
    last24h: z.number(),
    lastUseTs: z.number().nullable(),
  }),
  z.object({
    kind: z.literal("askDuration"),
    site: SiteRefSchema,
    attemptTs: z.number(),
    maxMinutes: z.number(),
    allowNoLimit: z.boolean(),
  }),
  z.object({ kind: z.literal("showReminder"), site: SiteRefSchema }),
  z.object({
    kind: z.literal("showBlocked"),
    site: SiteRefSchema,
    blocks: z.array(ActiveBlockSchema),
    interventionType: InterventionTypeSchema,
    config: InterventionConfigSchema,
  }),
  z.object({ kind: z.literal("allowed") }),
  /** Sent to every open target tab when blocks change; only the blocked screen reacts. */
  z.object({ kind: z.literal("blocksCleared") }),
]);
export type ToPage = z.infer<typeof ToPageSchema>;

/** overlay/popup/dashboard → background */
export const ToBackgroundSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("check"), url: z.string(), source: z.enum(["navigation", "reminder", "leftAllBlocks"]) }),
  z.object({
    kind: z.literal("continue"),
    host: HostSchema,
    attemptTs: z.number(),
    /** minutes chosen in the time picker; null = no limit / no picker */
    minutes: z.number().nullable(),
  }),
  z.object({ kind: z.literal("prevent"), host: HostSchema, attemptTs: z.number().nullable() }),
  z.object({ kind: z.literal("leaveBlocks"), blockIds: z.array(BlockIdSchema), minutes: z.number().nullable() }),
  z.object({ kind: z.literal("openDashboard"), path: z.string().optional() }),
]);
export type ToBackground = z.infer<typeof ToBackgroundSchema>;
