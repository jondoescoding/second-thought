import type { Attempt, SiteStats } from "./schemas.ts";

/** Each prevented open counts as three minutes not spent on the site. */
export const MINUTES_SAVED_PER_PREVENTED = 3;

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export function prevented(stats: SiteStats): number {
  return stats.attempts.filter((a) => a.outcome === "prevented").length;
}

export function timeSavedSeconds(stats: SiteStats): number {
  return prevented(stats) * MINUTES_SAVED_PER_PREVENTED * 60;
}

export function attemptsSince({ stats, since }: { stats: SiteStats; since: number }): number {
  return stats.attempts.filter((a) => a.ts >= since).length;
}

export function lastUse(stats: SiteStats): number | null {
  const continued = stats.attempts.filter((a) => a.outcome === "continued");
  return continued.length > 0 ? Math.max(...continued.map((a) => a.ts)) : null;
}

export type WeekBucket = { readonly weekStart: number; readonly attempts: number; readonly prevented: number };

/** Attempts per week, oldest first, from the first recorded week until now. */
export function weekly({ stats, now }: { stats: SiteStats; now: number }): readonly WeekBucket[] {
  if (stats.attempts.length === 0) return [];
  const first = Math.min(...stats.attempts.map((a) => a.ts));
  const buckets: WeekBucket[] = [];
  for (let start = first; start <= now; start += WEEK) {
    const inWeek = stats.attempts.filter((a) => a.ts >= start && a.ts < start + WEEK);
    buckets.push({ weekStart: start, attempts: inWeek.length, prevented: inWeek.filter((a) => a.outcome === "prevented").length });
  }
  return buckets;
}

/** Percent change of weekly attempts from the first week to the latest week. null if not enough data. */
export function trendPercent(buckets: readonly WeekBucket[]): number | null {
  const first = buckets[0];
  const latest = buckets.at(-1);
  if (!first || !latest || buckets.length < 2 || first.attempts === 0) return null;
  return Math.round(((latest.attempts - first.attempts) / first.attempts) * 100);
}

export function settle({ stats, ts, outcome }: { stats: SiteStats; ts: number; outcome: Attempt["outcome"] }): SiteStats {
  return { attempts: stats.attempts.map((a) => (a.ts === ts ? { ...a, outcome } : a)) };
}

/** Keeps a year of history so sync/local storage stays small. */
export function prune({ stats, now }: { stats: SiteStats; now: number }): SiteStats {
  return { attempts: stats.attempts.filter((a) => a.ts > now - 365 * DAY) };
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return "–";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"}`;
  const hours = minutes / 60;
  if (hours < 24) return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} hr${hours === 1 ? "" : "s"}`;
  const days = hours / 24;
  return `${days.toFixed(days < 10 ? 1 : 0)} days`;
}

export function formatAgo({ ts, now }: { ts: number; now: number }): string {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `${s} sec${s === 1 ? "" : "s"}`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min${m === 1 ? "" : "s"}`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hr${h === 1 ? "" : "s"}`;
  return `${Math.round(h / 24)} days`;
}
