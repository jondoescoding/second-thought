/** One website: stats, intervention timing, duration, re-intervention, domain scope, rename, remove. */
import * as stylex from "@stylexjs/stylex";
import { useMemo, useState } from "react";
import { ruleFor } from "../lib/config.ts";
import type { Host } from "../lib/host.ts";
import { DURATION_OPTIONS, MAX_INTERVAL_OPTIONS, type Timing, type TimingKind } from "../lib/schemas.ts";
import { attemptsSince, formatDuration, prevented, timeSavedSeconds, trendPercent, weekly, MINUTES_SAVED_PER_PREVENTED } from "../lib/stats.ts";
import { slots } from "../lib/storage.ts";
import { Button, Card, Divider, Modal, Row, SectionLabel, Select, TextInput, Toggle } from "../ui/kit.tsx";
import { IconBack } from "../ui/icons.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";
import { patchSiteSettings, removeSite, renameSite, setReIntervention } from "./actions.ts";
import { navigate } from "./Dashboard.tsx";
import { useNow, useSiteRules, useSlot } from "./hooks.ts";
import { useAllStats } from "./OverviewPage.tsx";
import { Favicon, TimingBadge } from "./parts.tsx";

const TIMING_LABEL: Record<TimingKind, string> = { immediately: "Immediately", delayed: "Delayed", alwaysAsk: "Always ask" };

export function SitePage({ host }: { host: Host }): React.JSX.Element {
  const rules = useSiteRules();
  const rule = ruleFor({ rules, host });
  const stats = useAllStats(rule ? [rule] : []).get(host) ?? { attempts: [] };
  const [reIntervention] = useSlot(slots.reIntervention);
  const now = useNow(60_000);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const weeks = useMemo(() => weekly({ stats, now }), [stats, now]);

  if (!rule) {
    return (
      <div {...stylex.props(s.page)}>
        <BackLink />
        <p {...stylex.props(s.muted)}>This website is not configured.</p>
      </div>
    );
  }

  const trend = trendPercent(weeks);
  const latestPrevented = weeks.at(-1)?.prevented ?? 0;
  const annualSeconds = latestPrevented * 52 * MINUTES_SAVED_PER_PREVENTED * 60;
  const setTiming = (timing: Timing): void => void patchSiteSettings({ host, patch: { timing } });

  return (
    <div {...stylex.props(s.page)}>
      <BackLink />
      <div {...stylex.props(s.head)}>
        <Favicon host={host} size={56} />
        <div {...stylex.props(s.headText)}>
          {renaming ? (
            <div {...stylex.props(s.renameRow)}>
              <TextInput
                label="Website name"
                value={name}
                autoFocus
                onChange={setName}
                onEnter={() => {
                  void renameSite({ host, name });
                  setRenaming(false);
                }}
              />
              <Button
                kind="primary"
                onClick={() => {
                  void renameSite({ host, name });
                  setRenaming(false);
                }}
              >
                Save
              </Button>
            </div>
          ) : (
            <h1 {...stylex.props(s.title)}>
              {rule.name} <TimingBadge timing={rule.timing.kind} enabled={rule.interventionEnabled} />
            </h1>
          )}
          <span {...stylex.props(s.muted)}>{host}</span>
        </div>
        <div {...stylex.props(s.headActions)}>
          <Button
            kind="ghost"
            onClick={() => {
              setName(rule.name);
              setRenaming(true);
            }}
          >
            Edit name
          </Button>
          <Button kind="danger" onClick={() => setConfirmRemove(true)}>
            Remove
          </Button>
        </div>
      </div>

      <SectionLabel>Stats</SectionLabel>
      <div {...stylex.props(s.stats)}>
        <Stat label="Time saved" value={formatDuration(timeSavedSeconds(stats))} />
        <Stat label="Prevented" value={prevented(stats) > 0 ? `${prevented(stats)}×` : "–"} />
        <Stat label="Last 24 hours" value={String(attemptsSince({ stats, since: now - 86_400_000 }))} hint="open attempts" />
        <Stat label="Annualized prediction" value={annualSeconds > 0 ? formatDuration(annualSeconds) : "–"} hint="time saved in 365 days at this week’s rate" />
      </div>
      <Card>
        <div {...stylex.props(s.chartHead)}>
          <span {...stylex.props(s.chartTitle)}>Open attempts per week</span>
          {trend !== null ? (
            <span {...stylex.props(trend <= 0 ? s.good : s.bad)}>
              {trend <= 0 ? "down" : "up"} {Math.abs(trend)}% since your first week
            </span>
          ) : null}
        </div>
        <WeekChart weeks={weeks.slice(-12)} />
      </Card>

      <SectionLabel>App-specific settings</SectionLabel>
      <Card>
        <Row label="Show intervention" hint={rule.interventionEnabled ? undefined : `If the intervention is disabled, you can still block ${rule.name}.`}>
          <Toggle label="Show intervention" checked={rule.interventionEnabled} onChange={(v) => void patchSiteSettings({ host, patch: { interventionEnabled: v } })} />
        </Row>
        <Divider />
        <div {...stylex.props(s.timingLabel)}>When should the intervention occur?</div>
        <div {...stylex.props(s.segmented)} role="radiogroup" aria-label="Intervention timing">
          {(["immediately", "delayed", "alwaysAsk"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              role="radio"
              aria-checked={rule.timing.kind === kind}
              disabled={!rule.interventionEnabled}
              onClick={() => setTiming(kind === "immediately" ? { kind } : kind === "delayed" ? { kind, delayMinutes: 5 } : { kind, maxMinutes: null })}
              {...stylex.props(s.segment, rule.timing.kind === kind && s.segmentOn)}
            >
              {TIMING_LABEL[kind]}
            </button>
          ))}
        </div>
        <TimingPreview timing={rule.timing} name={rule.name} />
        {rule.timing.kind === "delayed" ? (
          <Row label="Show intervention after" hint={`After ${rule.timing.delayMinutes} min of use per hour, an intervention is required to resume. Otherwise the limit resets at the start of a new hour.`}>
            <Stepper value={rule.timing.delayMinutes} min={1} max={15} onChange={(delayMinutes) => setTiming({ kind: "delayed", delayMinutes })} />
          </Row>
        ) : null}
        {rule.timing.kind === "alwaysAsk" ? (
          <Row label="Maximum time interval">
            <Select<number>
              label="Maximum time interval"
              value={rule.timing.maxMinutes ?? -1}
              options={[{ value: -1, label: `Default (${reIntervention.maxMinutes === 0 ? "No limit" : `${reIntervention.maxMinutes} minutes`})` }, ...MAX_INTERVAL_OPTIONS.map((m) => ({ value: m, label: m === 0 ? "No limit" : `${m} minutes` }))]}
              onChange={(v) => setTiming({ kind: "alwaysAsk", maxMinutes: v === -1 ? null : v })}
            />
          </Row>
        ) : null}
        <Divider />
        <Row label="App-specific duration">
          <Select<number>
            label="App-specific duration"
            value={rule.durationOverride ?? 0}
            options={[{ value: 0, label: "Default" }, ...DURATION_OPTIONS.map((d) => ({ value: d.seconds, label: d.seconds >= 60 ? `${d.seconds / 60} mins` : `${d.seconds}s` }))]}
            onChange={(v) => void patchSiteSettings({ host, patch: { durationOverride: v === 0 ? null : v } })}
          />
        </Row>
        <Divider />
        <Row label="Re-Intervention" hint={`Interrupt doomscrolling on ${rule.name} after a set time.`}>
          <Toggle label="Re-Intervention" checked={reIntervention.enabledFor.includes(host)} onChange={(v) => void setReIntervention({ host, enabled: v })} />
        </Row>
        <Divider />
        <Row
          label="Scope"
          hint={
            [rule.associatedDomains.length > 0 ? `+${rule.associatedDomains.length} domains` : null, rule.excludedSubdomains.length > 0 ? `${rule.excludedSubdomains.length} subdomains allowed` : null, rule.excludedPaths.length > 0 ? `${rule.excludedPaths.length} paths allowed` : null]
              .filter(Boolean)
              .join(" · ") || `${host} and all subdomains`
          }
        >
          <Button onClick={() => setScopeOpen(true)}>Configure (sub)domains</Button>
        </Row>
      </Card>

      <ScopeModal
        open={scopeOpen}
        onClose={() => setScopeOpen(false)}
        host={host}
        name={rule.name}
        initial={{ associatedDomains: rule.associatedDomains, excludedSubdomains: rule.excludedSubdomains, excludedPaths: rule.excludedPaths }}
      />

      <Modal
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title="Are you sure?"
        footer={
          <>
            <Button kind="ghost" onClick={() => setConfirmRemove(false)}>
              Cancel
            </Button>
            <Button
              kind="danger"
              onClick={() => {
                void removeSite(host).then(() => navigate({ kind: "overview" }));
              }}
            >
              Remove
            </Button>
          </>
        }
      >
        If you remove {rule.name}, you regain unrestricted access. Your website configuration will be reset, but you keep your usage data if you decide to add it again.
      </Modal>
    </div>
  );
}

function BackLink(): React.JSX.Element {
  return (
    <a href="#/overview" {...stylex.props(s.back)}>
      <IconBack /> Overview
    </a>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }): React.JSX.Element {
  return (
    <div {...stylex.props(s.stat)}>
      <div {...stylex.props(s.statValue)}>{value}</div>
      <div {...stylex.props(s.statLabel)}>{label}</div>
      {hint ? <div {...stylex.props(s.statHint)}>{hint}</div> : null}
    </div>
  );
}

function WeekChart({ weeks }: { weeks: readonly { weekStart: number; attempts: number; prevented: number }[] }): React.JSX.Element {
  if (weeks.length === 0) return <p {...stylex.props(s.muted)}>After using Second Thought on this website a bit longer, you will see how your usage changes over time.</p>;
  const max = Math.max(1, ...weeks.map((w) => w.attempts));
  return (
    <div {...stylex.props(s.chart)}>
      {weeks.map((w) => (
        <div key={w.weekStart} {...stylex.props(s.barCol)} title={`${w.attempts} attempts, ${w.prevented} prevented`}>
          <div {...stylex.props(s.barTrack)}>
            <div {...stylex.props(s.bar)} style={{ height: `${(w.attempts / max) * 100}%` }}>
              <div {...stylex.props(s.barPrevented)} style={{ height: `${w.attempts > 0 ? (w.prevented / w.attempts) * 100 : 0}%` }} />
            </div>
          </div>
          <span {...stylex.props(s.barLabel)}>{new Date(w.weekStart).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
        </div>
      ))}
    </div>
  );
}

function TimingPreview({ timing, name }: { timing: Timing; name: string }): React.JSX.Element {
  const steps: readonly string[] =
    timing.kind === "immediately"
      ? [`Open ${name}`, "Intervention", `Use ${name}`]
      : timing.kind === "delayed"
        ? [`Open ${name}`, `Use for ${timing.delayMinutes} min`, "Intervention"]
        : [`Open ${name}`, "Choose time", "Use for x min", "Intervention"];
  return (
    <div {...stylex.props(s.preview)} aria-label="Preview">
      {steps.map((step, i) => (
        <span key={step} {...stylex.props(s.previewStep)}>
          <span {...stylex.props(s.previewPill, step === "Intervention" && s.previewPillAccent)}>{step}</span>
          {i < steps.length - 1 ? <span {...stylex.props(s.previewArrow)}>→</span> : null}
        </span>
      ))}
    </div>
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }): React.JSX.Element {
  return (
    <div {...stylex.props(s.stepper)}>
      <Button kind="secondary" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
        −
      </Button>
      <span {...stylex.props(s.stepperValue)}>{value} min</span>
      <Button kind="secondary" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
        +
      </Button>
    </div>
  );
}

function splitList(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((t) => t.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, ""))
    .filter((t) => t.length > 0);
}

function ScopeModal({
  open,
  onClose,
  host,
  name,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  host: Host;
  name: string;
  initial: { associatedDomains: readonly string[]; excludedSubdomains: readonly string[]; excludedPaths: readonly string[] };
}): React.JSX.Element {
  const [domains, setDomains] = useState(initial.associatedDomains.join(", "));
  const [subs, setSubs] = useState(initial.excludedSubdomains.join(", "));
  const [paths, setPaths] = useState(initial.excludedPaths.join(", "));
  const save = async (): Promise<void> => {
    await patchSiteSettings({ host, patch: { associatedDomains: splitList(domains), excludedSubdomains: splitList(subs), excludedPaths: splitList(paths).map((p) => p.replace(/^\/+/, "")) } });
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Configure domain scope"
      footer={
        <>
          <Button kind="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" onClick={() => void save()}>
            Save
          </Button>
        </>
      }
    >
      <label {...stylex.props(s.field)}>
        <span {...stylex.props(s.fieldLabel)}>Active domains</span>
        <TextInput label="Active domains" value={domains} onChange={setDomains} placeholder="e.g. youtu.be, m.youtube.com" />
        <span>List extra domains you want to include for {name}.</span>
      </label>
      <label {...stylex.props(s.field)}>
        <span {...stylex.props(s.fieldLabel)}>Exclude subdomains</span>
        <TextInput label="Exclude subdomains" value={subs} onChange={setSubs} placeholder="List subdomains to allow..." />
        <span>Visiting these subdomains (*.{host}) will not trigger the intervention.</span>
      </label>
      <label {...stylex.props(s.field)}>
        <span {...stylex.props(s.fieldLabel)}>Exclude paths</span>
        <TextInput label="Exclude paths" value={paths} onChange={setPaths} placeholder="List paths to allow..." />
        <span>Visiting these paths ({host}/*) will not trigger the intervention.</span>
      </label>
    </Modal>
  );
}

const s = stylex.create({
  page: { display: "flex", flexDirection: "column", gap: space.md, maxWidth: "760px", marginInline: "auto" },
  back: { display: "inline-flex", alignItems: "center", gap: space.xxs, color: color.textMuted, textDecoration: "none", fontWeight: 600, fontSize: font.sm, width: "fit-content" },
  head: { display: "flex", alignItems: "center", gap: space.md, marginTop: space.sm },
  headText: { display: "flex", flexDirection: "column", gap: "2px", flex: 1, minWidth: 0 },
  headActions: { display: "flex", gap: space.xs },
  renameRow: { display: "flex", gap: space.xs, alignItems: "center" },
  title: { margin: 0, fontSize: font.xl, fontWeight: 800, display: "flex", alignItems: "center", gap: space.sm },
  muted: { color: color.textMuted, fontSize: font.sm, margin: 0 },
  stats: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: space.md },
  stat: { backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, display: "flex", flexDirection: "column", gap: "2px" },
  statValue: { fontSize: font.xl, fontWeight: 800 },
  statLabel: { fontSize: font.xs, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: color.textMuted },
  statHint: { fontSize: font.xs, color: color.textFaint },
  chartHead: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: space.md, gap: space.sm, flexWrap: "wrap" },
  chartTitle: { fontWeight: 700 },
  good: { color: "#5fd39a", fontSize: font.sm, fontWeight: 600 },
  bad: { color: color.yellow, fontSize: font.sm, fontWeight: 600 },
  chart: { display: "flex", alignItems: "flex-end", gap: space.xs, height: "160px" },
  barCol: { flex: 1, maxWidth: "56px", display: "flex", flexDirection: "column", alignItems: "center", gap: space.xxs, height: "100%" },
  barTrack: { flex: 1, width: "100%", display: "flex", alignItems: "flex-end" },
  bar: { width: "100%", minHeight: "2px", backgroundColor: color.surfaceHi, borderRadius: "6px", display: "flex", alignItems: "flex-end", overflow: "hidden" },
  barPrevented: { width: "100%", backgroundColor: color.accent },
  barLabel: { fontSize: "10px", color: color.textFaint, whiteSpace: "nowrap" },
  timingLabel: { fontSize: font.md, marginBottom: space.sm },
  segmented: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: space.xxs, backgroundColor: color.bg, padding: space.xxs, borderRadius: radius.md },
  segment: {
    appearance: "none",
    borderWidth: 0,
    paddingBlock: "10px",
    borderRadius: radius.sm,
    backgroundColor: { default: "transparent", ":hover": color.surface },
    color: color.textMuted,
    fontFamily: font.family,
    fontSize: font.sm,
    fontWeight: 600,
    cursor: "pointer",
    transitionProperty: "background-color, color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
  },
  segmentOn: { backgroundColor: { default: color.surfaceHi, ":hover": color.surfaceHi }, color: color.text },
  preview: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.xs, marginBlock: space.md },
  previewStep: { display: "inline-flex", alignItems: "center", gap: space.xs },
  previewPill: { fontSize: font.xs, fontWeight: 600, paddingBlock: "6px", paddingInline: "10px", borderRadius: radius.pill, backgroundColor: color.bg, color: color.textMuted },
  previewPillAccent: { backgroundColor: color.accentSoft, color: color.accent },
  previewArrow: { color: color.textFaint },
  stepper: { display: "flex", alignItems: "center", gap: space.xs },
  stepperValue: { minWidth: "64px", textAlign: "center", fontWeight: 700, fontVariantNumeric: "tabular-nums" },
  field: { display: "flex", flexDirection: "column", gap: space.xs },
  fieldLabel: { color: color.text, fontWeight: 600 },
});
