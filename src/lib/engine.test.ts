import { describe, expect, test } from "bun:test";
import { activeBlocks } from "./blocks.ts";
import { decideVisit, delayWindow, resolveAllowance, transitionAllowance } from "./engine.ts";
import { BlockIdSchema, DEFAULT_SITE_SETTINGS, type Block, type SiteSettings } from "./schemas.ts";

const NOW = new Date(2026, 11, 1, 14, 20, 0).getTime();
const id = BlockIdSchema.parse("b1");

describe("allowance machine", () => {
  test("leaving with 'allow once' revokes", () => {
    const next = transitionAllowance({ state: { kind: "active" }, event: { kind: "leftSite", now: NOW, switchTimeoutSeconds: null } });
    expect(next).toEqual({ kind: "none" });
  });
  test("leaving with a timeout starts an away window, coming back in time restores", () => {
    const away = transitionAllowance({ state: { kind: "active" }, event: { kind: "leftSite", now: NOW, switchTimeoutSeconds: 60 } });
    expect(away).toEqual({ kind: "away", deadline: NOW + 60_000 });
    expect(resolveAllowance({ state: away, now: NOW + 30_000, switchTimeoutSeconds: 60 })).toEqual({ allowed: true, next: { kind: "active" } });
    expect(resolveAllowance({ state: away, now: NOW + 61_000, switchTimeoutSeconds: 60 })).toEqual({ allowed: false, next: { kind: "none" } });
  });
  test("a stricter timeout set while away wins", () => {
    const away = { kind: "away" as const, deadline: NOW + 600_000 };
    expect(resolveAllowance({ state: away, now: NOW, switchTimeoutSeconds: 60 }).allowed).toBe(false);
    expect(resolveAllowance({ state: away, now: NOW, switchTimeoutSeconds: null }).allowed).toBe(false);
  });
});

describe("delay window", () => {
  test("first visit in an hour starts a full window", () => {
    expect(delayWindow({ delayMinutes: 5, startedAt: null, now: NOW })).toEqual({ remainingSeconds: 300, startedAt: NOW });
  });
  test("same hour counts down", () => {
    expect(delayWindow({ delayMinutes: 5, startedAt: NOW, now: NOW + 120_000 }).remainingSeconds).toBe(180);
    expect(delayWindow({ delayMinutes: 5, startedAt: NOW, now: NOW + 600_000 }).remainingSeconds).toBe(0);
  });
  test("resets at the next full hour", () => {
    const nextHour = new Date(2026, 11, 1, 15, 1, 0).getTime();
    expect(delayWindow({ delayMinutes: 5, startedAt: NOW, now: nextHour })).toEqual({ remainingSeconds: 300, startedAt: nextHour });
  });
});

describe("decideVisit", () => {
  const base = { source: "navigation" as const, blocking: [], settings: DEFAULT_SITE_SETTINGS, allowed: false, delayRemainingSeconds: 0, reInterventionEnabled: false };
  const withTiming = (timing: SiteSettings["timing"]): SiteSettings => ({ ...DEFAULT_SITE_SETTINGS, timing });

  test("blocks win over everything", () => {
    const blocking = [{ blockId: id, name: "Focus", strict: true, endsAt: null }];
    expect(decideVisit({ ...base, blocking, allowed: true }).kind).toBe("showBlocked");
  });
  test("immediately intervenes, with re-intervention prompt when enabled", () => {
    expect(decideVisit(base)).toEqual({ kind: "intervene", prompt: "none" });
    expect(decideVisit({ ...base, reInterventionEnabled: true })).toEqual({ kind: "intervene", prompt: "reIntervention" });
  });
  test("an allowance lets you through", () => {
    expect(decideVisit({ ...base, allowed: true })).toEqual({ kind: "allow", grant: false });
  });
  test("delayed waits, then intervenes", () => {
    const settings = withTiming({ kind: "delayed", delayMinutes: 5 });
    expect(decideVisit({ ...base, settings, delayRemainingSeconds: 200 })).toEqual({ kind: "waitDelay", seconds: 200 });
    expect(decideVisit({ ...base, settings })).toEqual({ kind: "intervene", prompt: "none" });
  });
  test("always ask asks for a duration first", () => {
    expect(decideVisit({ ...base, settings: withTiming({ kind: "alwaysAsk", maxMinutes: null }) })).toEqual({ kind: "askDuration" });
  });
  test("reminder source always intervenes", () => {
    expect(decideVisit({ ...base, source: "reminder", settings: withTiming({ kind: "alwaysAsk", maxMinutes: null }) }).kind).toBe("intervene");
  });
  test("intervention disabled passes", () => {
    expect(decideVisit({ ...base, settings: { ...DEFAULT_SITE_SETTINGS, interventionEnabled: false } })).toEqual({ kind: "allow", grant: false });
  });
});

describe("activeBlocks", () => {
  const block = (schedule: Block["schedule"]): Block => ({ id, name: "Focus", icon: "calendar", hosts: [], strict: false, schedule });
  const tuesday = new Date(2026, 11, 1).getDay();

  test("recurring window on matching day", () => {
    const active = activeBlocks({ blocks: [block({ kind: "recurring", days: [tuesday], startMinute: 9 * 60, endMinute: 17 * 60 })], sessions: [], pauses: [], now: NOW });
    expect(active[0]?.endsAt).toBe(new Date(2026, 11, 1, 17, 0).getTime());
  });
  test("overnight window: morning tail belongs to yesterday", () => {
    const early = new Date(2026, 11, 2, 3, 0).getTime();
    const active = activeBlocks({ blocks: [block({ kind: "recurring", days: [tuesday], startMinute: 22 * 60, endMinute: 6 * 60 })], sessions: [], pauses: [], now: early });
    expect(active.length).toBe(1);
  });
  test("once session and pause", () => {
    const b = block({ kind: "once", durationMinutes: 30 });
    const sessions = [{ blockId: id, startedAt: NOW - 1000, endsAt: NOW + 1_000_000 }];
    expect(activeBlocks({ blocks: [b], sessions, pauses: [], now: NOW }).length).toBe(1);
    expect(activeBlocks({ blocks: [b], sessions, pauses: [{ blockId: id, until: NOW + 5000 }], now: NOW }).length).toBe(0);
  });
});
