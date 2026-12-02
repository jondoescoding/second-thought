/** Block: manual and scheduled blocks, strict mode, leaving early through an intervention. */
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { activeBlocks, canBeStrict, type ActiveBlock } from "../lib/blocks.ts";
import { parseHost, type Host } from "../lib/host.ts";
import { BLOCK_ICONS, type Block, type BlockIcon, type BlockId } from "../lib/schemas.ts";
import { slots } from "../lib/storage.ts";
import { BasicBreath } from "../overlay/exercises.tsx";
import { Badge, Button, Divider, Modal, Row, Select, TextInput, Toggle } from "../ui/kit.tsx";
import { BlockGlyph, IconPlus } from "../ui/icons.tsx";
import { TimePicker } from "../ui/TimePicker.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";
import { deleteBlock, newBlockId, pauseBlock, resumeBlock, saveBlock, startSession, stopSession } from "./actions.ts";
import { useNow, useSiteRules, useSlot } from "./hooks.ts";
import { EmptyState, PageHeader } from "./parts.tsx";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const ONCE_DURATIONS = [15, 30, 60, 120, 240, 480] as const;

function fmtMinute(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

function parseTime(v: string): number {
  const [h = "0", m = "0"] = v.split(":");
  return Math.min(1439, Number(h) * 60 + Number(m));
}

function daysLabel(days: readonly number[]): string {
  const sorted = [...days].sort();
  if (sorted.length === 7) return "Every day";
  if (sorted.join() === "1,2,3,4,5") return "Every weekday";
  if (sorted.join() === "0,6") return "Every weekend";
  if (sorted.length === 0) return "Never";
  return sorted.map((d) => DAYS[d]).join(", ");
}

function scheduleLabel(block: Block): string {
  const sc = block.schedule;
  if (sc.kind === "once") return sc.durationMinutes === null ? "Single session, no limit." : `Single session, for ${durationLabel(sc.durationMinutes)}.`;
  const range = sc.startMinute === sc.endMinute ? "all day" : `${fmtMinute(sc.startMinute)} – ${fmtMinute(sc.endMinute)}`;
  return `${daysLabel(sc.days)}, ${range}`;
}

function durationLabel(minutes: number): string {
  return minutes >= 60 ? `${minutes / 60} hr${minutes === 60 ? "" : "s"}` : `${minutes} min`;
}

function timeLeft(endsAt: number | null, now: number): string {
  if (endsAt === null) return "no end";
  const m = Math.max(0, Math.ceil((endsAt - now) / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min left` : `${m} min left`;
}

function hostsLabel({ hosts, nameFor }: { hosts: readonly Host[]; nameFor: (h: Host) => string }): string {
  const [first, ...rest] = hosts;
  if (first === undefined) return "No websites";
  return rest.length === 0 ? nameFor(first) : `${nameFor(first)} + ${rest.length} others`;
}

type Gate = { readonly kind: "leave" | "remove" | "relax"; readonly block: Block };

export function BlockPage(): React.JSX.Element {
  const [blocks] = useSlot(slots.blocks);
  const [sessions] = useSlot(slots.sessions);
  const [pauses] = useSlot(slots.pauses);
  const rules = useSiteRules();
  const now = useNow(15_000);
  const active = activeBlocks({ blocks, sessions, pauses, now });
  const [editing, setEditing] = useState<Block | null>(null);
  const [gate, setGate] = useState<Gate | null>(null);

  const nameFor = (host: Host): string => rules.find((r) => r.host === host)?.name ?? host;

  const startEdit = (block: Block | null): void => {
    if (block === null) {
      setEditing({ id: newBlockId(), name: "Block", icon: "calendar", hosts: rules.map((r) => r.host), strict: false, schedule: { kind: "once", durationMinutes: 60 } });
      return;
    }
    const isActive = active.some((a) => a.blockId === block.id);
    if (isActive && block.strict) return;
    if (isActive) {
      setGate({ kind: "relax", block });
      return;
    }
    setEditing(block);
  };

  return (
    <div {...stylex.props(s.page)}>
      <PageHeader
        title="Block"
        description="Completely block distracting websites, and re-claim your routine using a schedule."
        action={
          <Button kind="primary" icon={<IconPlus />} onClick={() => startEdit(null)}>
            Add block
          </Button>
        }
      />
      {blocks.length === 0 ? (
        <EmptyState art="empty-block.webp" title="Block distracting websites">
          Set up manual or scheduled blocking, whatever works best for you.
        </EmptyState>
      ) : (
        <div {...stylex.props(s.list)}>
          {blocks.map((block) => {
            const live = active.find((a) => a.blockId === block.id) ?? null;
            const pause = pauses.find((p) => p.blockId === block.id && p.until > now) ?? null;
            return (
              <BlockCard
                key={block.id}
                block={block}
                live={live}
                pausedUntil={pause?.until ?? null}
                now={now}
                hostsLabel={hostsLabel({ hosts: block.hosts, nameFor })}
                onEdit={() => startEdit(block)}
                onStart={() => void startSession({ blockId: block.id, durationMinutes: block.schedule.kind === "once" ? block.schedule.durationMinutes : null })}
                onLeave={() => setGate({ kind: "leave", block })}
                onResume={() => void resumeBlock(block.id)}
              />
            );
          })}
          <div {...stylex.props(s.footer)}>
            <div>That’s all for now.</div>
            <div {...stylex.props(s.footerSub)}>Have a great day!</div>
          </div>
        </div>
      )}
      {editing ? (
        <BlockEditor
          initial={editing}
          sites={rules.map((r) => ({ host: r.host, name: r.name }))}
          isNew={!blocks.some((b) => b.id === editing.id)}
          onClose={() => setEditing(null)}
          onRemove={() => {
            const isActive = active.some((a) => a.blockId === editing.id);
            if (isActive) {
              setGate({ kind: "remove", block: editing });
              setEditing(null);
              return;
            }
            void deleteBlock(editing.id).then(() => setEditing(null));
          }}
        />
      ) : null}
      {gate ? (
        <GateModal
          gate={gate}
          onCancel={() => setGate(null)}
          onPass={async (minutes) => {
            const block = gate.block;
            if (gate.kind === "remove") await deleteBlock(block.id);
            if (gate.kind === "relax") {
              await pauseBlock({ blockId: block.id, until: Date.now() + 60_000 });
              setEditing(block);
            }
            if (gate.kind === "leave") {
              if (minutes === null && block.schedule.kind === "once") await stopSession(block.id);
              else {
                const live = active.find((a) => a.blockId === block.id);
                await pauseBlock({ blockId: block.id, until: minutes === null ? (live?.endsAt ?? Date.now() + 86_400_000) : Date.now() + minutes * 60_000 });
              }
            }
            setGate(null);
          }}
        />
      ) : null}
    </div>
  );
}

function BlockCard({
  block,
  live,
  pausedUntil,
  now,
  hostsLabel,
  onEdit,
  onStart,
  onLeave,
  onResume,
}: {
  block: Block;
  live: ActiveBlock | null;
  pausedUntil: number | null;
  now: number;
  hostsLabel: string;
  onEdit: () => void;
  onStart: () => void;
  onLeave: () => void;
  onResume: () => void;
}): React.JSX.Element {
  return (
    <div {...stylex.props(s.card, live !== null && s.cardLive)}>
      <span {...stylex.props(s.cardIcon, live !== null && s.cardIconLive)}>
        <BlockGlyph icon={block.icon} size={22} />
      </span>
      <div {...stylex.props(s.cardText)}>
        <div {...stylex.props(s.cardTitle)}>
          {block.name}
          {live ? <Badge tone="accent">Active · {timeLeft(live.endsAt, now)}</Badge> : null}
          {pausedUntil !== null ? <Badge tone="yellow">Disabled for {timeLeft(pausedUntil, now).replace(" left", "")}</Badge> : null}
          {block.strict ? <Badge tone="muted">Strict</Badge> : null}
        </div>
        <div {...stylex.props(s.cardSub)}>
          {hostsLabel} · {scheduleLabel(block)}
        </div>
      </div>
      <div {...stylex.props(s.cardActions)}>
        {live === null && pausedUntil === null && block.schedule.kind === "once" ? (
          <Button kind="primary" onClick={onStart}>
            Start now
          </Button>
        ) : null}
        {pausedUntil !== null ? <Button onClick={onResume}>Resume</Button> : null}
        {live !== null && !block.strict ? (
          <Button kind="ghost" onClick={onLeave}>
            Leave
          </Button>
        ) : null}
        <Button kind="secondary" onClick={onEdit} disabled={live !== null && block.strict} title={live !== null && block.strict ? "In strict mode, with the block active, settings cannot be changed." : undefined}>
          Edit
        </Button>
      </div>
    </div>
  );
}

function BlockEditor({
  initial,
  sites,
  isNew,
  onClose,
  onRemove,
}: {
  initial: Block;
  sites: readonly { host: Host; name: string }[];
  isNew: boolean;
  onClose: () => void;
  onRemove: () => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState<Block>(initial);
  const [extra, setExtra] = useState("");
  const strictAllowed = canBeStrict(draft);
  const known = new Set(sites.map((x) => x.host));
  const allHosts = [...sites, ...draft.hosts.filter((h) => !known.has(h)).map((h) => ({ host: h, name: h }))];

  const toggleHost = (host: Host): void => setDraft({ ...draft, hosts: draft.hosts.includes(host) ? draft.hosts.filter((h) => h !== host) : [...draft.hosts, host] });
  const addExtra = (): void => {
    const host = parseHost(extra);
    if (host && !draft.hosts.includes(host)) setDraft({ ...draft, hosts: [...draft.hosts, host] });
    setExtra("");
  };

  const save = async (startNow: boolean): Promise<void> => {
    const block: Block = { ...draft, strict: draft.strict && canBeStrict(draft), name: draft.name.trim() || (draft.schedule.kind === "recurring" ? "Recurring Block" : "Block") };
    await saveBlock(block);
    if (startNow && block.schedule.kind === "once") await startSession({ blockId: block.id, durationMinutes: block.schedule.durationMinutes });
    onClose();
  };

  const sc = draft.schedule;
  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? `New ${sc.kind === "recurring" ? "Recurring Block" : "Block"}` : draft.name}
      footer={
        <>
          {!isNew ? (
            <Button kind="danger" onClick={onRemove}>
              Remove
            </Button>
          ) : null}
          <Button kind="ghost" onClick={onClose}>
            Cancel
          </Button>
          {sc.kind === "once" ? (
            <>
              <Button onClick={() => void save(false)}>Save</Button>
              <Button kind="primary" onClick={() => void save(true)}>
                {isNew ? "Start now" : "Start again"}
              </Button>
            </>
          ) : (
            <Button kind="primary" onClick={() => void save(false)}>
              Add to schedule
            </Button>
          )}
        </>
      }
    >
      <div {...stylex.props(s.nameRow)}>
        <TextInput label="Block name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} placeholder="Block name" />
      </div>
      <div {...stylex.props(s.iconRow)} role="radiogroup" aria-label="Pick an icon">
        {BLOCK_ICONS.map((icon: BlockIcon) => (
          <button key={icon} type="button" role="radio" aria-checked={draft.icon === icon} aria-label={icon} onClick={() => setDraft({ ...draft, icon })} {...stylex.props(s.iconBtn, draft.icon === icon && s.iconBtnOn)}>
            <BlockGlyph icon={icon} />
          </button>
        ))}
      </div>

      <div {...stylex.props(s.fieldLabel)}>Blocked sites</div>
      <div {...stylex.props(s.chips)}>
        {allHosts.map((x) => (
          <button key={x.host} type="button" aria-pressed={draft.hosts.includes(x.host)} onClick={() => toggleHost(x.host)} {...stylex.props(s.chip, draft.hosts.includes(x.host) && s.chipOn)}>
            {draft.hosts.includes(x.host) ? "✓ " : "+ "}
            {x.name}
          </button>
        ))}
      </div>
      <div {...stylex.props(s.nameRow)}>
        <TextInput label="Add website" value={extra} onChange={setExtra} onEnter={addExtra} placeholder="Select websites or enter URL..." />
        <Button onClick={addExtra}>Add</Button>
      </div>

      <Divider />
      <div {...stylex.props(s.fieldLabel)}>Schedule</div>
      <div {...stylex.props(s.segmented)} role="radiogroup" aria-label="Schedule">
        <button type="button" role="radio" aria-checked={sc.kind === "recurring"} onClick={() => setDraft({ ...draft, schedule: { kind: "recurring", days: [1, 2, 3, 4, 5], startMinute: 9 * 60, endMinute: 17 * 60 } })} {...stylex.props(s.segment, sc.kind === "recurring" && s.segmentOn)}>
          Recurring
        </button>
        <button type="button" role="radio" aria-checked={sc.kind === "once"} onClick={() => setDraft({ ...draft, schedule: { kind: "once", durationMinutes: 60 } })} {...stylex.props(s.segment, sc.kind === "once" && s.segmentOn)}>
          Once
        </button>
      </div>
      {sc.kind === "recurring" ? (
        <>
          <div {...stylex.props(s.days)}>
            {DAYS.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-pressed={sc.days.includes(i)}
                onClick={() => setDraft({ ...draft, schedule: { ...sc, days: sc.days.includes(i) ? sc.days.filter((x) => x !== i) : [...sc.days, i] } })}
                {...stylex.props(s.day, sc.days.includes(i) && s.dayOn)}
              >
                {d}
              </button>
            ))}
          </div>
          <div {...stylex.props(s.timeRow)}>
            <label {...stylex.props(s.timeField)}>
              From
              <input type="time" value={fmtMinute(sc.startMinute)} onChange={(e) => setDraft({ ...draft, schedule: { ...sc, startMinute: parseTime(e.currentTarget.value) } })} {...stylex.props(s.time)} />
            </label>
            <label {...stylex.props(s.timeField)}>
              To
              <input type="time" value={fmtMinute(sc.endMinute)} onChange={(e) => setDraft({ ...draft, schedule: { ...sc, endMinute: parseTime(e.currentTarget.value) } })} {...stylex.props(s.time)} />
            </label>
          </div>
          <span {...stylex.props(s.hint)}>{scheduleLabel(draft)}. Same start and end time means all day.</span>
        </>
      ) : (
        <Row label="Duration">
          <Select<number>
            label="Duration"
            value={sc.durationMinutes ?? 0}
            options={[...ONCE_DURATIONS.map((m) => ({ value: m, label: durationLabel(m) })), { value: 0, label: "No limit" }]}
            onChange={(v) => setDraft({ ...draft, schedule: { kind: "once", durationMinutes: v === 0 ? null : v }, strict: v === 0 ? false : draft.strict })}
          />
        </Row>
      )}

      <Divider />
      <Row label="Strict mode" hint={strictAllowed ? "With strict mode on, there is no way to leave an active block. Without it, you can leave early after an intervention." : "Set a fixed duration to disallow leaving the block early."}>
        <Toggle label="Strict mode" checked={draft.strict && strictAllowed} disabled={!strictAllowed} onChange={(strict) => setDraft({ ...draft, strict })} />
      </Row>
    </Modal>
  );
}

/** Leaving, relaxing or removing an active block costs an intervention, then (for leave) a time choice. */
function GateModal({ gate, onCancel, onPass }: { gate: Gate; onCancel: () => void; onPass: (minutes: number | null) => Promise<void> }): React.JSX.Element {
  const [config] = useSlot(slots.interventions);
  const [step, setStep] = useState<"breath" | "decide" | "time">("breath");
  const [minutes, setMinutes] = useState<number | null>(5);
  const name = gate.block.name;
  const verb = gate.kind === "leave" ? "Leave" : gate.kind === "remove" ? "Remove" : "Relax";
  return (
    <Modal
      open
      onClose={onCancel}
      title={gate.kind === "leave" ? `Do you really want to leave ${name} right now?` : `Do you really want to ${verb.toLowerCase()} ${name}?`}
      footer={
        step === "time" ? (
          <>
            {gate.block.schedule.kind === "once" ? (
              <Button kind="ghost" onClick={() => void onPass(null)}>
                Quit session
              </Button>
            ) : null}
            <Button kind="primary" onClick={() => void onPass(minutes ?? 5)}>
              Leave for {minutes ?? 5} min
            </Button>
          </>
        ) : (
          <>
            <Button kind="primary" onClick={onCancel}>
              {gate.kind === "leave" ? `Keep ${name} active` : `I don’t want to ${verb.toLowerCase()} ${name}`}
            </Button>
            <Button kind="ghost" disabled={step !== "decide"} onClick={() => (gate.kind === "leave" ? setStep("time") : void onPass(null))}>
              {verb} {name}
            </Button>
          </>
        )
      }
    >
      {step === "time" ? (
        <>
          <span>Be mindful – give yourself the time you need, but stick to your intentions.</span>
          <div {...stylex.props(s.centerPicker)}>
            <TimePicker maxMinutes={60} allowNoLimit={false} onChange={setMinutes} />
          </div>
        </>
      ) : (
        <>
          <span>Consider why you set up {name} in the first place.</span>
          <div {...stylex.props(s.gateBreath)}>
            <BasicBreath config={config} siteName={null} last24h={null} lastUseTs={null} onDone={() => setStep("decide")} />
          </div>
        </>
      )}
    </Modal>
  );
}

const s = stylex.create({
  page: { display: "flex", flexDirection: "column", maxWidth: "680px", marginInline: "auto" },
  list: { display: "flex", flexDirection: "column", gap: space.md },
  card: {
    display: "flex",
    alignItems: "center",
    gap: space.md,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "transparent",
    transitionProperty: "border-color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
  },
  cardLive: { borderColor: "rgba(255,138,76,0.45)" },
  cardIcon: { width: "44px", height: "44px", borderRadius: radius.md, backgroundColor: color.surfaceHi, color: color.textMuted, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 },
  cardIconLive: { backgroundColor: color.accentSoft, color: color.accent },
  cardText: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: space.xxs },
  cardTitle: { display: "flex", alignItems: "center", gap: space.xs, flexWrap: "wrap", fontWeight: 700, fontSize: font.md },
  cardSub: { color: color.textMuted, fontSize: font.sm },
  cardActions: { display: "flex", gap: space.xs, flexShrink: 0 },
  footer: { textAlign: "center", color: color.textMuted, paddingBlock: space.xl, fontSize: font.md },
  footerSub: { color: color.textFaint, fontSize: font.sm },
  nameRow: { display: "flex", gap: space.xs, alignItems: "center" },
  iconRow: { display: "flex", gap: space.xs, flexWrap: "wrap" },
  iconBtn: {
    appearance: "none",
    borderWidth: 0,
    width: "40px",
    height: "40px",
    borderRadius: radius.sm,
    backgroundColor: { default: color.bg, ":hover": color.surfaceHi },
    color: color.textMuted,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  iconBtnOn: { backgroundColor: { default: color.accentSoft, ":hover": color.accentSoft }, color: color.accent },
  fieldLabel: { color: color.text, fontWeight: 600 },
  chips: { display: "flex", flexWrap: "wrap", gap: space.xs },
  chip: {
    appearance: "none",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.line,
    backgroundColor: { default: color.bg, ":hover": color.surfaceHi },
    color: color.textMuted,
    borderRadius: radius.pill,
    paddingBlock: "8px",
    paddingInline: "14px",
    fontFamily: font.family,
    fontSize: font.sm,
    fontWeight: 600,
    cursor: "pointer",
  },
  chipOn: { backgroundColor: { default: color.accentSoft, ":hover": color.accentSoft }, color: color.accent, borderColor: "rgba(255,138,76,0.4)" },
  segmented: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: space.xxs, backgroundColor: color.bg, padding: space.xxs, borderRadius: radius.md },
  segment: {
    appearance: "none",
    borderWidth: 0,
    paddingBlock: "10px",
    borderRadius: radius.sm,
    backgroundColor: "transparent",
    color: color.textMuted,
    fontFamily: font.family,
    fontSize: font.sm,
    fontWeight: 600,
    cursor: "pointer",
  },
  segmentOn: { backgroundColor: color.surfaceHi, color: color.text },
  days: { display: "flex", gap: space.xxs, flexWrap: "wrap" },
  day: {
    appearance: "none",
    borderWidth: 0,
    width: "52px",
    paddingBlock: "8px",
    borderRadius: radius.sm,
    backgroundColor: color.bg,
    color: color.textMuted,
    fontFamily: font.family,
    fontSize: font.sm,
    fontWeight: 600,
    cursor: "pointer",
  },
  dayOn: { backgroundColor: color.accentSoft, color: color.accent },
  timeRow: { display: "flex", gap: space.md },
  timeField: { display: "flex", flexDirection: "column", gap: space.xxs, color: color.textMuted, fontSize: font.sm },
  time: { fontFamily: font.family, fontSize: font.md, color: color.text, backgroundColor: color.bg, borderWidth: 0, borderRadius: radius.sm, paddingBlock: "10px", paddingInline: space.sm, colorScheme: "dark" },
  hint: { color: color.textFaint, fontSize: font.xs },
  centerPicker: { display: "flex", justifyContent: "center", paddingBlock: space.md },
  gateBreath: { paddingBlock: space.md, transform: "scale(0.8)", transformOrigin: "top center", marginBottom: "-60px" },
});
