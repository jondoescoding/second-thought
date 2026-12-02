import type { Block, BlockId, BlockPause, BlockSession } from "./schemas.ts";
import type { Host } from "./host.ts";

export type ActiveBlock = {
  readonly blockId: BlockId;
  readonly name: string;
  readonly strict: boolean;
  /** epoch ms, or null when the block has no end. */
  readonly endsAt: number | null;
};

const DAY_MS = 86_400_000;

function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function atMinute({ base, minute, dayOffset }: { base: Date; minute: number; dayOffset: number }): number {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, Math.floor(minute / 60), minute % 60, 0, 0);
  return d.getTime();
}

/** When is a recurring window active, and when does the current one end? */
function recurringWindow({
  days,
  startMinute,
  endMinute,
  now,
}: {
  days: readonly number[];
  startMinute: number;
  endMinute: number;
  now: number;
}): number | null {
  const date = new Date(now);
  const today = date.getDay();
  const yesterday = (today + 6) % 7;
  const m = minuteOfDay(date);
  if (startMinute === endMinute) {
    return days.includes(today) ? atMinute({ base: date, minute: 0, dayOffset: 1 }) : null;
  }
  if (startMinute < endMinute) {
    return days.includes(today) && m >= startMinute && m < endMinute ? atMinute({ base: date, minute: endMinute, dayOffset: 0 }) : null;
  }
  // Crosses midnight: today's evening part, or the morning tail of yesterday's window.
  if (days.includes(today) && m >= startMinute) return atMinute({ base: date, minute: endMinute, dayOffset: 1 });
  if (days.includes(yesterday) && m < endMinute) return atMinute({ base: date, minute: endMinute, dayOffset: 0 });
  return null;
}

export function activeBlocks({
  blocks,
  sessions,
  pauses,
  now,
}: {
  blocks: readonly Block[];
  sessions: readonly BlockSession[];
  pauses: readonly BlockPause[];
  now: number;
}): readonly ActiveBlock[] {
  const paused = new Set(pauses.filter((p) => p.until > now).map((p) => p.blockId));
  const out: ActiveBlock[] = [];
  for (const block of blocks) {
    if (paused.has(block.id)) continue;
    const schedule = block.schedule;
    switch (schedule.kind) {
      case "recurring": {
        const endsAt = recurringWindow({ ...schedule, now });
        if (endsAt !== null) out.push({ blockId: block.id, name: block.name, strict: block.strict, endsAt });
        break;
      }
      case "once": {
        const session = sessions.find((s) => s.blockId === block.id);
        if (session && session.startedAt <= now && (session.endsAt === null || session.endsAt > now)) {
          out.push({ blockId: block.id, name: block.name, strict: block.strict, endsAt: session.endsAt });
        }
        break;
      }
      default: {
        const _exhaustive: never = schedule;
        return _exhaustive;
      }
    }
  }
  return out;
}

export function blocksFor({ host, blocks, active }: { host: Host; blocks: readonly Block[]; active: readonly ActiveBlock[] }): readonly ActiveBlock[] {
  return active.filter((a) => blocks.find((b) => b.id === a.blockId)?.hosts.includes(host) ?? false);
}

/** A strict block with no end could lock a person out forever, so "no limit" is never strict. */
export function canBeStrict(block: Pick<Block, "schedule">): boolean {
  return !(block.schedule.kind === "once" && block.schedule.durationMinutes === null);
}

export { DAY_MS };
