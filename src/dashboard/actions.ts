/** Writes that the dashboard makes. Each one is a small read-modify-write on one slot. */
import { nameForHost } from "../lib/catalog.ts";
import type { Host } from "../lib/host.ts";
import { BlockIdSchema, type Block, type BlockId, type SiteSettings } from "../lib/schemas.ts";
import { read, remove, siteSettingsSlot, slots, update, write } from "../lib/storage.ts";

export async function addSite(host: Host): Promise<void> {
  await update(slots.sites, (sites) => (sites.some((s) => s.host === host) ? sites : [...sites, { host, name: nameForHost(host), addedAt: Date.now() }]));
}

export async function removeSite(host: Host): Promise<void> {
  await update(slots.sites, (sites) => sites.filter((s) => s.host !== host));
  await remove(siteSettingsSlot(host));
  await update(slots.reIntervention, (r) => ({ ...r, enabledFor: r.enabledFor.filter((h) => h !== host) }));
}

export async function renameSite({ host, name }: { host: Host; name: string }): Promise<void> {
  const trimmed = name.trim();
  if (trimmed.length === 0) return;
  await update(slots.sites, (sites) => sites.map((s) => (s.host === host ? { ...s, name: trimmed } : s)));
}

export async function patchSiteSettings({ host, patch }: { host: Host; patch: Partial<SiteSettings> }): Promise<void> {
  const current = await read(siteSettingsSlot(host));
  await write(siteSettingsSlot(host), { ...current, ...patch });
}

export async function setReIntervention({ host, enabled }: { host: Host; enabled: boolean }): Promise<void> {
  await update(slots.reIntervention, (r) => ({
    ...r,
    enabledFor: enabled ? (r.enabledFor.includes(host) ? r.enabledFor : [...r.enabledFor, host]) : r.enabledFor.filter((h) => h !== host),
  }));
}

export function newBlockId(): BlockId {
  return BlockIdSchema.parse(`blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`);
}

export async function saveBlock(block: Block): Promise<void> {
  await update(slots.blocks, (blocks) => (blocks.some((b) => b.id === block.id) ? blocks.map((b) => (b.id === block.id ? block : b)) : [...blocks, block]));
}

export async function deleteBlock(blockId: BlockId): Promise<void> {
  await update(slots.blocks, (blocks) => blocks.filter((b) => b.id !== blockId));
  await update(slots.sessions, (s) => s.filter((x) => x.blockId !== blockId));
  await update(slots.pauses, (p) => p.filter((x) => x.blockId !== blockId));
}

export async function startSession({ blockId, durationMinutes }: { blockId: BlockId; durationMinutes: number | null }): Promise<void> {
  const now = Date.now();
  await update(slots.sessions, (s) => [...s.filter((x) => x.blockId !== blockId), { blockId, startedAt: now, endsAt: durationMinutes === null ? null : now + durationMinutes * 60_000 }]);
  await update(slots.pauses, (p) => p.filter((x) => x.blockId !== blockId));
}

export async function stopSession(blockId: BlockId): Promise<void> {
  await update(slots.sessions, (s) => s.filter((x) => x.blockId !== blockId));
}

export async function pauseBlock({ blockId, until }: { blockId: BlockId; until: number }): Promise<void> {
  await update(slots.pauses, (p) => [...p.filter((x) => x.blockId !== blockId), { blockId, until }]);
}

export async function resumeBlock(blockId: BlockId): Promise<void> {
  await update(slots.pauses, (p) => p.filter((x) => x.blockId !== blockId));
}
