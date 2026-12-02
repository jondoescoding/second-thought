import { useCallback, useEffect, useState } from "react";
import { loadSiteRules, type SiteRule } from "../lib/config.ts";
import { read, write, watch, type Slot } from "../lib/storage.ts";

/** Live value of a storage slot plus a setter. */
export function useSlot<T>(slot: Slot<T>): readonly [T, (next: T) => Promise<void>] {
  const [value, setValue] = useState<T>(slot.fallback);
  useEffect(() => {
    let alive = true;
    const load = (): void => {
      read(slot)
        .then((v) => alive && setValue(v))
        .catch(() => undefined);
    };
    load();
    const stop = watch([slot], load);
    return () => {
      alive = false;
      stop();
    };
  }, [slot.area, slot.key]);
  const set = useCallback(
    async (next: T) => {
      setValue(next);
      await write(slot, next);
    },
    [slot.area, slot.key],
  );
  return [value, set];
}

/** Every configured site with its settings, refreshed on any sync change. */
export function useSiteRules(): readonly SiteRule[] {
  const [rules, setRules] = useState<readonly SiteRule[]>([]);
  useEffect(() => {
    let alive = true;
    const load = (): void => {
      loadSiteRules()
        .then((r) => alive && setRules(r))
        .catch(() => undefined);
    };
    load();
    const stop = watch([], load);
    return () => {
      alive = false;
      stop();
    };
  }, []);
  return rules;
}

/** Re-renders every `ms` so countdowns stay fresh. */
export function useNow(ms: number): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
