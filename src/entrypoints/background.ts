/**
 * The driver. It reads state, asks the pure engine what to do, and runs the effects:
 * storage writes, alarms, tab closes, and messages to the page overlay.
 */
import { browser, type Browser } from "wxt/browser";
import { defineBackground } from "wxt/utils/define-background";
import { activeBlocks, blocksFor } from "../lib/blocks.ts";
import { loadSiteRules, type SiteRule } from "../lib/config.ts";
import { decideVisit, delayWindow, promptMaxMinutes, resolveAllowance, transitionAllowance, type AllowanceEvent, type VisitSource } from "../lib/engine.ts";
import { matchSite, type Host } from "../lib/host.ts";
import { createLogger } from "../lib/log.ts";
import { ToBackgroundSchema, type ToBackground, type ToPage } from "../lib/messages.ts";
import type { BlockId, InterventionType } from "../lib/schemas.ts";
import { attemptsSince, lastUse, prune, settle } from "../lib/stats.ts";
import { allowanceSlot, delayStartSlot, read, slots, statsSlot, update, watch, write } from "../lib/storage.ts";

const log = createLogger({ component: "background" });

const REMINDER_PREFIX = "reminder:";
const TICK_ALARM = "tick";

/* ------------------------------------------------------------------ allowance */

async function applyAllowance({ host, event }: { host: Host; event: AllowanceEvent }): Promise<void> {
  const before = await read(allowanceSlot(host));
  const after = transitionAllowance({ state: before, event });
  if (after.kind === before.kind && JSON.stringify(after) === JSON.stringify(before)) return;
  await write(allowanceSlot(host), after);
  log.info({ msg: "allowance.transition", fields: { host, from: before.kind, to: after.kind, event: event.kind } });
}

/** Leaving one target for another page: every other granted site starts its away window. */
async function leaveOthers({ rules, keep }: { rules: readonly SiteRule[]; keep: Host | null }): Promise<void> {
  const [options, pending] = await Promise.all([read(slots.options), read(slots.pendingReminders)]);
  const now = Date.now();
  for (const rule of rules) {
    if (rule.host === keep || pending.includes(rule.host)) continue;
    await applyAllowance({ host: rule.host, event: { kind: "leftSite", now, switchTimeoutSeconds: options.switchTimeoutSeconds } });
  }
}

/* ------------------------------------------------------------------ reminders (alarms) */

async function scheduleReminder({ host, seconds }: { host: Host; seconds: number }): Promise<void> {
  await browser.alarms.create(`${REMINDER_PREFIX}${host}`, { when: Date.now() + seconds * 1000 });
  await update(slots.pendingReminders, (hosts) => (hosts.includes(host) ? hosts : [...hosts, host]));
  log.info({ msg: "reminder.scheduled", fields: { host, seconds } });
}

async function clearReminder(host: Host): Promise<void> {
  await browser.alarms.clear(`${REMINDER_PREFIX}${host}`);
  await update(slots.pendingReminders, (hosts) => hosts.filter((h) => h !== host));
}

/* ------------------------------------------------------------------ stats */

async function addAttempt(host: Host): Promise<number> {
  const ts = Date.now();
  await update(statsSlot(host), (stats) => prune({ stats: { attempts: [...stats.attempts, { ts, outcome: "pending" }] }, now: ts }));
  return ts;
}

/* ------------------------------------------------------------------ page messaging */

async function sendToTab({ tabId, message }: { tabId: number; message: ToPage }): Promise<void> {
  try {
    await browser.tabs.sendMessage(tabId, message);
  } catch {
    // No overlay in this tab (browser pages, tab still loading). The page asks again when it loads.
  }
}

function pickIntervention(enabled: readonly InterventionType[]): InterventionType {
  return enabled[Math.floor(Math.random() * enabled.length)] ?? "basicBreath";
}

/* ------------------------------------------------------------------ the visit */

/**
 * `full` handles a real visit. `blocksOnly` re-checks an open tab after blocks changed or a minute
 * passed: it only shows or clears the blocked screen, so it never restarts an intervention.
 */
type VisitMode = "full" | "blocksOnly";

async function handleVisit({ tab, url, source, mode = "full" }: { tab: Browser.tabs.Tab; url: string; source: VisitSource; mode?: VisitMode }): Promise<void> {
  const tabId = tab.id;
  if (tabId === undefined) return;
  const rules = await loadSiteRules();
  const rule = matchSite({ pageUrl: url, rules });
  if (mode === "full" && tab.active) await leaveOthers({ rules, keep: rule?.host ?? null });
  if (mode === "full" && tab.active) await closeAbandonedInterventions({ rules, keepTabId: tabId });
  if (rule === null) return;
  if (mode === "blocksOnly") {
    await recheckBlocks({ tabId, rule });
    return;
  }

  const now = Date.now();
  const [blocks, sessions, pauses, options, reIntervention, interventions, allowance, delayStart] = await Promise.all([
    read(slots.blocks),
    read(slots.sessions),
    read(slots.pauses),
    read(slots.options),
    read(slots.reIntervention),
    read(slots.interventions),
    read(allowanceSlot(rule.host)),
    read(delayStartSlot(rule.host)),
  ]);

  const blocking = blocksFor({ host: rule.host, blocks, active: activeBlocks({ blocks, sessions, pauses, now }) });
  const resolved = resolveAllowance({ state: allowance, now, switchTimeoutSeconds: options.switchTimeoutSeconds });
  if (resolved.next.kind !== allowance.kind) {
    await write(allowanceSlot(rule.host), resolved.next);
    log.info({ msg: "allowance.transition", fields: { host: rule.host, from: allowance.kind, to: resolved.next.kind, event: "visit" } });
  }
  const window =
    rule.timing.kind === "delayed" ? delayWindow({ delayMinutes: rule.timing.delayMinutes, startedAt: delayStart, now }) : { remainingSeconds: 0, startedAt: delayStart ?? now };
  if (rule.timing.kind === "delayed" && window.startedAt !== delayStart) await write(delayStartSlot(rule.host), window.startedAt);

  const decision = decideVisit({
    source,
    blocking,
    settings: rule,
    allowed: resolved.allowed,
    delayRemainingSeconds: window.remainingSeconds,
    reInterventionEnabled: reIntervention.enabledFor.includes(rule.host),
  });
  log.info({ msg: "visit.decision", fields: { host: rule.host, source, decision: decision.kind } });

  const site = { host: rule.host, name: rule.name };
  const config = rule.durationOverride === null ? interventions : { ...interventions, durationSeconds: rule.durationOverride };
  const maxMinutes = promptMaxMinutes({ settings: rule, globalMaxMinutes: reIntervention.maxMinutes });
  const allowNoLimit = reIntervention.allowNoLimit || maxMinutes === 0;

  switch (decision.kind) {
    case "showBlocked": {
      await addAttempt(rule.host);
      await applyAllowance({ host: rule.host, event: { kind: "revoked" } });
      await sendToTab({
        tabId,
        message: { kind: "showBlocked", site, blocks: [...decision.blocks], interventionType: pickIntervention(interventions.enabled), config: interventions },
      });
      return;
    }
    case "allow": {
      if (decision.grant) await applyAllowance({ host: rule.host, event: { kind: "granted" } });
      await sendToTab({ tabId, message: { kind: "allowed" } });
      return;
    }
    case "waitDelay": {
      await scheduleReminder({ host: rule.host, seconds: decision.seconds });
      await sendToTab({ tabId, message: { kind: "allowed" } });
      return;
    }
    case "askDuration": {
      const attemptTs = await addAttempt(rule.host);
      await sendToTab({ tabId, message: { kind: "askDuration", site, attemptTs, maxMinutes, allowNoLimit } });
      return;
    }
    case "intervene": {
      const stats = await read(statsSlot(rule.host));
      const attemptTs = await addAttempt(rule.host);
      await sendToTab({
        tabId,
        message: {
          kind: "showIntervention",
          site,
          attemptTs,
          prompt: decision.prompt,
          interventionType: pickIntervention(config.enabled),
          config,
          maxMinutes,
          allowNoLimit,
          last24h: attemptsSince({ stats, since: now - 86_400_000 }) + 1,
          lastUseTs: lastUse(stats),
        },
      });
      return;
    }
    default: {
      const _exhaustive: never = decision;
      return _exhaustive;
    }
  }
}

async function recheckBlocks({ tabId, rule }: { tabId: number; rule: SiteRule }): Promise<void> {
  const now = Date.now();
  const [blocks, sessions, pauses, interventions] = await Promise.all([read(slots.blocks), read(slots.sessions), read(slots.pauses), read(slots.interventions)]);
  const blocking = blocksFor({ host: rule.host, blocks, active: activeBlocks({ blocks, sessions, pauses, now }) });
  const site = { host: rule.host, name: rule.name };
  if (blocking.length > 0) {
    await applyAllowance({ host: rule.host, event: { kind: "revoked" } });
    await sendToTab({ tabId, message: { kind: "showBlocked", site, blocks: [...blocking], interventionType: pickIntervention(interventions.enabled), config: interventions } });
    return;
  }
  await sendToTab({ tabId, message: { kind: "blocksCleared" } });
}

/** "Close tab on intervention exit": tabs left sitting on an unanswered intervention get closed. */
async function closeAbandonedInterventions({ rules, keepTabId }: { rules: readonly SiteRule[]; keepTabId: number | null }): Promise<void> {
  const options = await read(slots.options);
  if (!options.closeTabOnExit) return;
  const tabs = await browser.tabs.query({});
  for (const tab of tabs) {
    if (tab.id === undefined || tab.id === keepTabId || !tab.url) continue;
    const rule = matchSite({ pageUrl: tab.url, rules });
    if (!rule) continue;
    const stats = await read(statsSlot(rule.host));
    const last = stats.attempts.at(-1);
    if (last?.outcome === "pending") {
      await write(statsSlot(rule.host), settle({ stats, ts: last.ts, outcome: "prevented" }));
      await browser.tabs.remove(tab.id).catch(() => undefined);
      log.info({ msg: "tab.closedOnExit", fields: { host: rule.host, tabId: tab.id } });
    }
  }
}

async function recheckOpenTabs(): Promise<void> {
  const tabs = await browser.tabs.query({});
  await Promise.all(tabs.filter((t) => t.url).map((t) => handleVisit({ tab: t, url: t.url ?? "", source: "navigation", mode: "blocksOnly" })));
}

/* ------------------------------------------------------------------ blocks */

async function leaveBlocks({ blockIds, minutes }: { blockIds: readonly BlockId[]; minutes: number | null }): Promise<void> {
  const now = Date.now();
  const blocks = await read(slots.blocks);
  const active = activeBlocks({ blocks, sessions: await read(slots.sessions), pauses: await read(slots.pauses), now });
  for (const blockId of blockIds) {
    const block = blocks.find((b) => b.id === blockId);
    if (!block || block.strict) continue;
    if (minutes === null && block.schedule.kind === "once") {
      await update(slots.sessions, (s) => s.filter((x) => x.blockId !== blockId));
      log.info({ msg: "block.quit", fields: { blockId } });
      continue;
    }
    const until = minutes === null ? (active.find((a) => a.blockId === blockId)?.endsAt ?? now + 86_400_000) : now + minutes * 60_000;
    await update(slots.pauses, (p) => [...p.filter((x) => x.blockId !== blockId), { blockId, until }]);
    log.info({ msg: "block.paused", fields: { blockId, until } });
  }
}

/* ------------------------------------------------------------------ messages */

async function handleMessage({ message, sender }: { message: ToBackground; sender: Browser.runtime.MessageSender }): Promise<void> {
  switch (message.kind) {
    case "check": {
      if (!sender.tab || sender.documentLifecycle === "prerender" || sender.frameId !== 0) return;
      await handleVisit({ tab: sender.tab, url: message.url, source: message.source });
      return;
    }
    case "continue": {
      await applyAllowance({ host: message.host, event: { kind: "granted" } });
      await update(statsSlot(message.host), (stats) => settle({ stats, ts: message.attemptTs, outcome: "continued" }));
      if (message.minutes !== null && message.minutes > 0) await scheduleReminder({ host: message.host, seconds: message.minutes * 60 });
      else await clearReminder(message.host);
      return;
    }
    case "prevent": {
      const attemptTs = message.attemptTs;
      if (attemptTs !== null) await update(statsSlot(message.host), (stats) => settle({ stats, ts: attemptTs, outcome: "prevented" }));
      if (sender.tab?.id !== undefined) await browser.tabs.remove(sender.tab.id).catch(() => undefined);
      return;
    }
    case "leaveBlocks": {
      await leaveBlocks({ blockIds: message.blockIds, minutes: message.minutes });
      return;
    }
    case "openDashboard": {
      await browser.tabs.create({ url: browser.runtime.getURL(`/options.html${message.path ?? ""}`) });
      return;
    }
    default: {
      const _exhaustive: never = message;
      return _exhaustive;
    }
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((raw: unknown, sender: Browser.runtime.MessageSender) => {
    const parsed = ToBackgroundSchema.safeParse(raw);
    if (!parsed.success) return undefined;
    handleMessage({ message: parsed.data, sender }).catch((error: unknown) => log.error({ msg: "message.failed", fields: { kind: parsed.data.kind, error: String(error) } }));
    return undefined;
  });

  browser.tabs.onActivated.addListener(({ tabId }) => {
    browser.tabs
      .get(tabId)
      .then((tab) => (tab.url ? handleVisit({ tab, url: tab.url, source: "navigation" }) : undefined))
      .catch((error: unknown) => log.error({ msg: "activate.failed", fields: { error: String(error) } }));
  });

  browser.windows.onFocusChanged.addListener((windowId) => {
    const run = async (): Promise<void> => {
      if (windowId === browser.windows.WINDOW_ID_NONE) {
        await leaveOthers({ rules: await loadSiteRules(), keep: null });
        await closeAbandonedInterventions({ rules: await loadSiteRules(), keepTabId: null });
        return;
      }
      const [tab] = await browser.tabs.query({ active: true, windowId });
      if (tab?.url) await handleVisit({ tab, url: tab.url, source: "navigation" });
    };
    run().catch((error: unknown) => log.error({ msg: "focus.failed", fields: { error: String(error) } }));
  });

  browser.alarms.onAlarm.addListener((alarm) => {
    const run = async (): Promise<void> => {
      if (alarm.name === TICK_ALARM) {
        await recheckOpenTabs();
        return;
      }
      if (!alarm.name.startsWith(REMINDER_PREFIX)) return;
      const rules = await loadSiteRules();
      const rule = rules.find((r) => `${REMINDER_PREFIX}${r.host}` === alarm.name);
      if (!rule) return;
      await update(slots.pendingReminders, (hosts) => hosts.filter((h) => h !== rule.host));
      await applyAllowance({ host: rule.host, event: { kind: "revoked" } });
      log.info({ msg: "reminder.fired", fields: { host: rule.host } });
      const tabs = await browser.tabs.query({ active: true });
      for (const tab of tabs) {
        if (tab.id !== undefined && tab.url && matchSite({ pageUrl: tab.url, rules })?.host === rule.host) {
          await sendToTab({ tabId: tab.id, message: { kind: "showReminder", site: { host: rule.host, name: rule.name } } });
        }
      }
    };
    run().catch((error: unknown) => log.error({ msg: "alarm.failed", fields: { alarm: alarm.name, error: String(error) } }));
  });

  watch([slots.blocks, slots.sessions, slots.pauses], () => {
    recheckOpenTabs().catch((error: unknown) => log.error({ msg: "blocks.recheck.failed", fields: { error: String(error) } }));
  });

  browser.runtime.onInstalled.addListener(({ reason }) => {
    browser.alarms.create(TICK_ALARM, { periodInMinutes: 1 }).catch(() => undefined);
    if (reason === "install") browser.tabs.create({ url: browser.runtime.getURL("/options.html") }).catch(() => undefined);
  });
  browser.runtime.onStartup.addListener(() => {
    browser.alarms.create(TICK_ALARM, { periodInMinutes: 1 }).catch(() => undefined);
  });

  log.info({ msg: "background.started" });
});
