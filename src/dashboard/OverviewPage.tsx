/** Overview: add websites, see every target with its time saved. */
import * as stylex from "@stylexjs/stylex";
import { useEffect, useMemo, useRef, useState } from "react";
import { nameForHost, searchCatalog } from "../lib/catalog.ts";
import type { SiteRule } from "../lib/config.ts";
import { parseHost, type Host } from "../lib/host.ts";
import type { SiteStats, TimingKind } from "../lib/schemas.ts";
import { formatDuration, prevented, timeSavedSeconds } from "../lib/stats.ts";
import { read, statsSlot, watch } from "../lib/storage.ts";
import { Button, Modal, Row, Select, Toggle } from "../ui/kit.tsx";
import { IconChevron, IconPlus, IconSearch } from "../ui/icons.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";
import { addSite, patchSiteSettings, setReIntervention } from "./actions.ts";
import { navigate } from "./Dashboard.tsx";
import { useSiteRules } from "./hooks.ts";
import { EmptyState, Favicon, TimingBadge } from "./parts.tsx";

export function useAllStats(rules: readonly SiteRule[]): ReadonlyMap<Host, SiteStats> {
  const [stats, setStats] = useState<ReadonlyMap<Host, SiteStats>>(new Map());
  const hosts = rules.map((r) => r.host).join("|");
  useEffect(() => {
    let alive = true;
    const load = (): void => {
      Promise.all(rules.map(async (r) => [r.host, await read(statsSlot(r.host))] as const))
        .then((entries) => alive && setStats(new Map(entries)))
        .catch(() => undefined);
    };
    load();
    const stop = watch([], load);
    return () => {
      alive = false;
      stop();
    };
  }, [hosts]);
  return stats;
}

export function OverviewPage(): React.JSX.Element {
  const rules = useSiteRules();
  const stats = useAllStats(rules);
  const [suggest, setSuggest] = useState<Host | null>(null);
  const totals = useMemo(() => {
    let saved = 0;
    let stopped = 0;
    for (const s of stats.values()) {
      saved += timeSavedSeconds(s);
      stopped += prevented(s);
    }
    return { saved, stopped };
  }, [stats]);

  return (
    <div {...stylex.props(s.page)}>
      <SiteSearch
        configured={rules.map((r) => r.host)}
        onAdd={async (host) => {
          await addSite(host);
          setSuggest(host);
        }}
      />
      {rules.length === 0 ? (
        <EmptyState art="empty-overview.webp" title="Add your first website">
          Configure distracting websites to show an intervention.
        </EmptyState>
      ) : (
        <>
          <div {...stylex.props(s.grid)}>
            {rules.map((rule) => (
              <SiteCard key={rule.host} rule={rule} stats={stats.get(rule.host) ?? { attempts: [] }} />
            ))}
          </div>
          <div {...stylex.props(s.summary)}>
            <SummaryStat label="Time saved" value={formatDuration(totals.saved)} />
            <SummaryStat label="Prevented" value={totals.stopped > 0 ? `${totals.stopped}×` : "–"} />
            <SummaryStat label="Websites" value={String(rules.length)} />
          </div>
        </>
      )}
      {suggest ? <SuggestModal host={suggest} onClose={() => setSuggest(null)} /> : null}
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div {...stylex.props(s.summaryCell)}>
      <div {...stylex.props(s.summaryValue)}>{value}</div>
      <div {...stylex.props(s.cardLabel)}>{label}</div>
    </div>
  );
}

function SiteCard({ rule, stats }: { rule: SiteRule; stats: SiteStats }): React.JSX.Element {
  const saved = timeSavedSeconds(stats);
  return (
    <button type="button" onClick={() => navigate({ kind: "site", host: rule.host })} {...stylex.props(s.card)}>
      <div {...stylex.props(s.cardHead)}>
        <Favicon host={rule.host} />
        <span {...stylex.props(s.cardName)}>{rule.name}</span>
        <TimingBadge timing={rule.timing.kind} enabled={rule.interventionEnabled} />
        <span {...stylex.props(s.chevron)}>
          <IconChevron size={26} />
        </span>
      </div>
      <div>
        <div {...stylex.props(s.cardValue)}>{saved > 0 ? formatDuration(saved) : <span {...stylex.props(s.dash)} />}</div>
        <div {...stylex.props(s.cardLabel)}>Time saved</div>
      </div>
    </button>
  );
}

function SiteSearch({ configured, onAdd }: { configured: readonly Host[]; onAdd: (host: Host) => Promise<void> }): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const typed = parseHost(query);
  const matches = searchCatalog(query)
    .map((c) => parseHost(c.host))
    .filter((h): h is Host => h !== null && !configured.includes(h))
    .slice(0, 8);
  const options: readonly Host[] = typed && !configured.includes(typed) && !matches.includes(typed) ? [typed, ...matches] : matches;

  useEffect(() => {
    const onDown = (e: MouseEvent): void => {
      if (boxRef.current && e.target instanceof Node && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const pick = async (host: Host): Promise<void> => {
    setQuery("");
    setOpen(false);
    await onAdd(host);
  };

  return (
    <div ref={boxRef} {...stylex.props(s.searchBox)}>
      <label {...stylex.props(s.search)}>
        <span {...stylex.props(s.searchIcon)}>
          <IconSearch />
        </span>
        <input
          value={query}
          placeholder="Enter website to add..."
          aria-label="Enter website to add"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            const first = options[0];
            if (e.key === "Enter" && first) void pick(first);
            if (e.key === "Escape") setOpen(false);
          }}
          {...stylex.props(s.searchInput)}
        />
      </label>
      {open ? (
        <div {...stylex.props(s.menu)} role="listbox">
          {options.length === 0 ? (
            <div {...stylex.props(s.menuEmpty)}>No websites found. Please enter a URL, website title or keywords.</div>
          ) : (
            options.map((host) => (
              <button key={host} type="button" role="option" aria-selected={false} onClick={() => void pick(host)} {...stylex.props(s.menuItem)}>
                <Favicon host={host} size={24} />
                <span {...stylex.props(s.menuName)}>{nameForHost(host)}</span>
                <span {...stylex.props(s.menuHost)}>{host}</span>
                <span {...stylex.props(s.menuAdd)}>
                  <IconPlus />
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

const TIMING_OPTIONS: readonly { value: TimingKind; label: string }[] = [
  { value: "immediately", label: "Immediately" },
  { value: "delayed", label: "Delayed (5 min / hour)" },
  { value: "alwaysAsk", label: "Always ask" },
];

function SuggestModal({ host, onClose }: { host: Host; onClose: () => void }): React.JSX.Element {
  const [timing, setTiming] = useState<TimingKind>("immediately");
  const [reIntervention, setRe] = useState(false);
  const name = nameForHost(host);
  const confirm = async (): Promise<void> => {
    const next = timing === "immediately" ? { kind: "immediately" as const } : timing === "delayed" ? { kind: "delayed" as const, delayMinutes: 5 } : { kind: "alwaysAsk" as const, maxMinutes: null };
    await patchSiteSettings({ host, patch: { timing: next } });
    await setReIntervention({ host, enabled: reIntervention });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={
        <>
          Customize <span {...stylex.props(s.accent)}>{name}</span>
        </>
      }
      footer={
        <>
          <Button kind="ghost" onClick={onClose}>
            Skip
          </Button>
          <Button kind="primary" onClick={() => void confirm()}>
            Confirm
          </Button>
        </>
      }
    >
      <span>Visiting {name} will now be interrupted by Second Thought. Customize specific settings below.</span>
      <Row label="Intervention timing">
        <Select label="Intervention timing" value={timing} options={TIMING_OPTIONS} onChange={setTiming} />
      </Row>
      <Row label="Re-Intervention" hint="Interrupt doomscrolling after a set time.">
        <Toggle label="Re-Intervention" checked={reIntervention} onChange={setRe} />
      </Row>
      <span>
        You can customize more settings{" "}
        <a href={`#/site/${encodeURIComponent(host)}`} onClick={onClose} {...stylex.props(s.link)}>
          here
        </a>
        .
      </span>
    </Modal>
  );
}

const s = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: space.lg },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: space.lg },
  card: {
    appearance: "none",
    borderWidth: 0,
    textAlign: "left",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: space.xl,
    minHeight: "200px",
    padding: space.lg,
    paddingInline: "28px",
    borderRadius: radius.xl,
    backgroundColor: { default: color.surface, ":hover": color.surfaceHi },
    color: color.text,
    fontFamily: font.family,
    cursor: "pointer",
    transitionProperty: "background-color, transform",
    transitionDuration: motion.press,
    transitionTimingFunction: motion.easeOut,
    transform: { default: "scale(1)", ":active": "scale(0.985)" },
    outline: { default: "none", ":focus-visible": `2px solid ${color.accent}` },
  },
  cardHead: { display: "flex", alignItems: "center", gap: space.md },
  cardName: { fontSize: font.lg, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  chevron: { marginLeft: "auto", color: color.text, display: "inline-flex" },
  cardValue: { fontSize: font.xxl, fontWeight: 800, letterSpacing: "-0.02em", minHeight: "48px", display: "flex", alignItems: "center" },
  dash: { display: "inline-block", width: "24px", height: "4px", borderRadius: "2px", backgroundColor: color.text },
  cardLabel: { fontSize: font.sm, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: color.textMuted },
  summary: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: space.lg, marginTop: space.md },
  summaryCell: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg },
  summaryValue: { fontSize: font.xl, fontWeight: 800 },
  searchBox: { position: "relative" },
  search: { display: "flex", alignItems: "center", gap: space.md, backgroundColor: color.surface, borderRadius: radius.xl, paddingInline: space.lg, height: "88px", cursor: "text" },
  searchIcon: { color: color.textMuted, display: "inline-flex" },
  searchInput: {
    flex: 1,
    borderWidth: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: color.text,
    fontFamily: font.family,
    fontSize: font.lg,
    "::placeholder": { color: color.textFaint },
  },
  menu: {
    position: "absolute",
    top: "calc(100% + 8px)",
    left: 0,
    right: 0,
    zIndex: 5,
    backgroundColor: color.surfaceHi,
    borderRadius: radius.lg,
    padding: space.xs,
    boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
    maxHeight: "360px",
    overflowY: "auto",
    transformOrigin: "top center",
  },
  menuEmpty: { padding: space.md, color: color.textMuted, fontSize: font.sm },
  menuItem: {
    appearance: "none",
    borderWidth: 0,
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: space.sm,
    padding: space.sm,
    borderRadius: radius.md,
    backgroundColor: { default: "transparent", ":hover": color.surfacePress },
    color: color.text,
    fontFamily: font.family,
    fontSize: font.md,
    cursor: "pointer",
    textAlign: "left",
  },
  menuName: { fontWeight: 600 },
  menuHost: { color: color.textMuted, fontSize: font.sm },
  menuAdd: { marginLeft: "auto", color: color.accent, display: "inline-flex" },
  accent: { color: color.accent },
  link: { color: color.accent },
});
