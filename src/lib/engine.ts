/**
 * The pure core: what happens when a person opens a target site.
 * No browser APIs here. The background driver feeds events in and runs the effects out.
 * See docs/STATES.md for the diagrams.
 */
import type { ActiveBlock } from "./blocks.ts";
import type { Allowance, SiteSettings } from "./schemas.ts";

/* ------------------------------------------------------------------ allowance machine */

export type AllowanceEvent =
  | { readonly kind: "granted" }
  | { readonly kind: "revoked" }
  | { readonly kind: "leftSite"; readonly now: number; readonly switchTimeoutSeconds: number | null };

export const INITIAL_ALLOWANCE: Allowance = { kind: "none" };

export function transitionAllowance({ state, event }: { state: Allowance; event: AllowanceEvent }): Allowance {
  switch (event.kind) {
    case "granted":
      return { kind: "active" };
    case "revoked":
      return { kind: "none" };
    case "leftSite":
      switch (state.kind) {
        case "none":
          return state;
        case "away":
          return state;
        case "active":
          return event.switchTimeoutSeconds === null
            ? { kind: "none" }
            : { kind: "away", deadline: event.now + event.switchTimeoutSeconds * 1000 };
        default: {
          const _exhaustive: never = state;
          return _exhaustive;
        }
      }
    default: {
      const _exhaustive: never = event;
      return _exhaustive;
    }
  }
}

/** On a visit: may the person pass without a new intervention, and what is the allowance after? */
export function resolveAllowance({
  state,
  now,
  switchTimeoutSeconds,
}: {
  state: Allowance;
  now: number;
  switchTimeoutSeconds: number | null;
}): { readonly allowed: boolean; readonly next: Allowance } {
  switch (state.kind) {
    case "none":
      return { allowed: false, next: state };
    case "active":
      return { allowed: true, next: state };
    case "away": {
      const left = state.deadline - now;
      // A shorter timeout set while away still applies; "once" (null) never lets you back.
      const stillValid = left > 0 && switchTimeoutSeconds !== null && left <= switchTimeoutSeconds * 1000;
      return stillValid ? { allowed: true, next: { kind: "active" } } : { allowed: false, next: { kind: "none" } };
    }
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

/* ------------------------------------------------------------------ delayed-mode window */

/**
 * Delayed mode gives `delayMinutes` of free use per clock hour.
 * The window starts on the first visit in an hour and resets at the next full hour.
 */
export function delayWindow({
  delayMinutes,
  startedAt,
  now,
}: {
  delayMinutes: number;
  startedAt: number | null;
  now: number;
}): { readonly remainingSeconds: number; readonly startedAt: number } {
  const hour = (t: number): number => Math.floor(t / 3_600_000);
  if (startedAt !== null && hour(startedAt) === hour(now)) {
    const usedSeconds = (now - startedAt) / 1000;
    return { remainingSeconds: Math.max(delayMinutes * 60 - usedSeconds, 0), startedAt };
  }
  return { remainingSeconds: delayMinutes * 60, startedAt: now };
}

/* ------------------------------------------------------------------ visit decision */

export type VisitSource = "navigation" | "reminder" | "leftAllBlocks";

export type PromptKind = "none" | "reIntervention" | "initial";

export type Decision =
  | { readonly kind: "showBlocked"; readonly blocks: readonly ActiveBlock[] }
  | { readonly kind: "allow"; readonly grant: boolean }
  | { readonly kind: "intervene"; readonly prompt: PromptKind }
  | { readonly kind: "askDuration" }
  | { readonly kind: "waitDelay"; readonly seconds: number };

export function decideVisit({
  source,
  blocking,
  settings,
  allowed,
  delayRemainingSeconds,
  reInterventionEnabled,
}: {
  source: VisitSource;
  blocking: readonly ActiveBlock[];
  settings: SiteSettings;
  allowed: boolean;
  delayRemainingSeconds: number;
  reInterventionEnabled: boolean;
}): Decision {
  if (blocking.length > 0) return { kind: "showBlocked", blocks: blocking };
  if (!settings.interventionEnabled) return { kind: "allow", grant: false };
  if (source === "leftAllBlocks") return { kind: "allow", grant: true };
  if (allowed) return { kind: "allow", grant: false };
  const intervene: Decision = { kind: "intervene", prompt: reInterventionEnabled ? "reIntervention" : "none" };
  if (source === "reminder") return intervene;
  switch (settings.timing.kind) {
    case "immediately":
      return intervene;
    case "delayed":
      return delayRemainingSeconds > 0 ? { kind: "waitDelay", seconds: delayRemainingSeconds } : intervene;
    case "alwaysAsk":
      return { kind: "askDuration" };
    default: {
      const _exhaustive: never = settings.timing;
      return _exhaustive;
    }
  }
}

/** Upper bound for the time picker, in minutes. 0 = no limit offered. */
export function promptMaxMinutes({ settings, globalMaxMinutes }: { settings: SiteSettings; globalMaxMinutes: number }): number {
  return settings.timing.kind === "alwaysAsk" && settings.timing.maxMinutes !== null ? settings.timing.maxMinutes : globalMaxMinutes;
}
