/** Customize: intervention types, intervention options, re-intervention. */
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import type { Host } from "../lib/host.ts";
import {
  CHARSETS,
  DEFAULT_INTERVENTION_CONFIG,
  DEFAULT_PHRASE,
  DURATION_OPTIONS,
  MAX_INTERVAL_OPTIONS,
  SWITCH_TIMEOUT_OPTIONS,
  TEXT_LENGTH_OPTIONS,
  type Charset,
  type InterventionConfig,
  type InterventionType,
} from "../lib/schemas.ts";
import { slots } from "../lib/storage.ts";
import { BasicBreath, MinimalBreath, TypeRandomText } from "../overlay/exercises.tsx";
import { Button, Callout, Card, Divider, Modal, Row, SectionLabel, Select, TextInput, Toggle } from "../ui/kit.tsx";
import { IconArrow, IconPlay, IconPrivate, LaptopArt } from "../ui/icons.tsx";
import { color, font, radius, space } from "../ui/tokens.stylex.ts";
import { useSiteRules, useSlot } from "./hooks.ts";
import { PageHeader } from "./parts.tsx";

const TYPES: readonly { id: InterventionType; title: string; description: string; art: "breath" | "minimal" | "text" }[] = [
  { id: "basicBreath", title: "Basic Breath", description: "Forces you to take a deep breath every time you open a target.", art: "breath" },
  { id: "minimalBreath", title: "Minimal Breathing", description: "A simple version of the breathing exercise – without text or stats.", art: "minimal" },
  { id: "typeRandomText", title: "Type Random Text", description: "A task for your brain to divert your attention from bad habits.", art: "text" },
];

const CHARSET_LABEL: Record<Charset, string> = {
  alphabetLowerCase: "Lowercase alphabet (easy)",
  alphabetMixedCase: "Mixed case alphabet (medium)",
  alphaNumeric: "Alphanumeric (hard)",
  alphaNumericSpecial: "Alphanumeric + special characters (extreme)",
};

function durationLabel(id: string, seconds: number): string {
  const name = id.charAt(0).toUpperCase() + id.slice(1);
  return seconds >= 60 ? `${name} (${seconds / 60} mins)` : `${name} (${seconds}s)`;
}

export function CustomizePage(): React.JSX.Element {
  const [config, setConfig] = useSlot(slots.interventions);
  const [options, setOptions] = useSlot(slots.options);
  const [reIntervention, setReIntervention] = useSlot(slots.reIntervention);
  const [dismissed, setDismissed] = useSlot(slots.privateCalloutDismissed);
  const rules = useSiteRules();
  const [privateAllowed, setPrivateAllowed] = useState(true);
  const [editing, setEditing] = useState<InterventionType | null>(null);
  const [preview, setPreview] = useState<InterventionType | null>(null);

  useEffect(() => {
    browser.extension
      .isAllowedIncognitoAccess()
      .then(setPrivateAllowed)
      .catch(() => setPrivateAllowed(true));
  }, []);

  const toggleType = (id: InterventionType): void => {
    if (config.enabled.includes(id)) {
      setEditing(id);
      return;
    }
    void setConfig({ ...config, enabled: [...config.enabled, id] });
  };

  return (
    <div {...stylex.props(s.page)}>
      <PageHeader title="Customize" description="Tune the intervention to help you best to regain your focus. We recommend longer interventions for the best results." />

      {!privateAllowed && !dismissed ? (
        <Callout title="Disabled in InPrivate mode" icon={<IconPrivate />} onDismiss={() => void setDismissed(true)}>
          Enable Second Thought to work in InPrivate mode. Open Edge’s extension settings, find Second Thought, and enable “Allow in InPrivate”.
        </Callout>
      ) : null}

      <SectionLabel>Intervention type</SectionLabel>
      <Card pad={false}>
        {TYPES.map((t, i) => {
          const on = config.enabled.includes(t.id);
          return (
            <div key={t.id} {...stylex.props(s.typeRow, i > 0 && s.typeRowLine)}>
              <LaptopArt kind={t.art} active={on} />
              <div {...stylex.props(s.typeText)}>
                <div {...stylex.props(s.typeTitle)}>{t.title}</div>
                <div {...stylex.props(s.typeDesc)}>{t.description}</div>
              </div>
              <div {...stylex.props(s.typeActions)}>
                <button type="button" aria-label={`Show preview of ${t.title}`} title="Show preview" onClick={() => setPreview(t.id)} {...stylex.props(s.play)}>
                  <IconPlay />
                </button>
                <Button kind="secondary" onClick={() => toggleType(t.id)}>
                  {on ? "Modify" : "Add"}
                </Button>
              </div>
            </div>
          );
        })}
      </Card>
      <p {...stylex.props(s.footnote)}>You can select as many interventions as you like. Every time you open a target website, Second Thought randomly picks one of the selected interventions.</p>

      <SectionLabel>Intervention options</SectionLabel>
      <Card>
        <Row label="Intentional website switching:">
          <Select<number>
            label="Intentional website switching"
            value={options.switchTimeoutSeconds ?? 0}
            options={SWITCH_TIMEOUT_OPTIONS.map((t) => ({ value: t ?? 0, label: t === null ? "Allow to open once" : `Allow leaving for ${t / 60} min` }))}
            onChange={(v) => void setOptions({ ...options, switchTimeoutSeconds: v === 0 ? null : v })}
          />
        </Row>
        <Divider />
        <Row label="Close tab on intervention exit:">
          <Toggle label="Close tab on intervention exit" checked={options.closeTabOnExit} onChange={(v) => void setOptions({ ...options, closeTabOnExit: v })} />
        </Row>
      </Card>

      <SectionLabel>Re-Intervention</SectionLabel>
      <Card>
        <div {...stylex.props(s.diagram)}>
          <figure {...stylex.props(s.figure)}>
            <LaptopArt kind="breath" active />
            <figcaption>Intervention</figcaption>
          </figure>
          <span {...stylex.props(s.arrow)}>
            <IconArrow />
          </span>
          <figure {...stylex.props(s.figure)}>
            <LaptopArt kind="scroll" active />
            <figcaption>Scroll</figcaption>
          </figure>
          <span {...stylex.props(s.arrow)}>
            <IconArrow />
          </span>
          <figure {...stylex.props(s.figure)}>
            <LaptopArt kind="breath" active />
            <figcaption>Re-Intervention</figcaption>
          </figure>
        </div>
        <p {...stylex.props(s.explain)}>Re-Interventions interrupt doomscrolling on any target website after a set time, requiring another intervention to resume use.</p>
        <Divider />
        <div {...stylex.props(s.siteChipsLabel)}>Enable Re-Interventions on:</div>
        <div {...stylex.props(s.chips)}>
          {rules.length === 0 ? <span {...stylex.props(s.typeDesc)}>Add websites on the Overview page first.</span> : null}
          {rules.map((r) => {
            const on = reIntervention.enabledFor.includes(r.host);
            const toggle = (): void => {
              const enabledFor: Host[] = on ? reIntervention.enabledFor.filter((h) => h !== r.host) : [...reIntervention.enabledFor, r.host];
              void setReIntervention({ ...reIntervention, enabledFor });
            };
            return (
              <button key={r.host} type="button" aria-pressed={on} onClick={toggle} {...stylex.props(s.chip, on && s.chipOn)}>
                {on ? "✓ " : "+ "}
                {r.name}
              </button>
            );
          })}
          {rules.length > 1 ? (
            <button
              type="button"
              onClick={() => void setReIntervention({ ...reIntervention, enabledFor: reIntervention.enabledFor.length === rules.length ? [] : rules.map((r) => r.host) })}
              {...stylex.props(s.chip)}
            >
              {reIntervention.enabledFor.length === rules.length ? "Deselect all" : "Select all"}
            </button>
          ) : null}
        </div>
        <Divider />
        <Row label="Show “No Limit” time interval:">
          <Toggle label="Show No Limit time interval" checked={reIntervention.allowNoLimit} onChange={(v) => void setReIntervention({ ...reIntervention, allowNoLimit: v })} />
        </Row>
        <Divider />
        <Row label="Maximum time interval:">
          <Select<number>
            label="Maximum time interval"
            value={reIntervention.maxMinutes}
            options={MAX_INTERVAL_OPTIONS.map((m) => ({ value: m, label: m === 0 ? "No limit" : `${m} minutes` }))}
            onChange={(v) => void setReIntervention({ ...reIntervention, maxMinutes: v })}
          />
        </Row>
      </Card>

      {editing ? <TypeSettingsModal type={editing} config={config} onClose={() => setEditing(null)} onSave={(next) => void setConfig(next).then(() => setEditing(null))} /> : null}
      {preview ? <PreviewLayer type={preview} config={config} onExit={() => setPreview(null)} /> : null}
    </div>
  );
}

function TypeSettingsModal({ type, config, onClose, onSave }: { type: InterventionType; config: InterventionConfig; onClose: () => void; onSave: (next: InterventionConfig) => void }): React.JSX.Element {
  const [draft, setDraft] = useState(config);
  const meta = TYPES.find((t) => t.id === type);
  const isBreath = type === "basicBreath" || type === "minimalBreath";
  const removeType = (): void => {
    const enabled = draft.enabled.filter((t) => t !== type);
    onSave({ ...draft, enabled: enabled.length > 0 ? enabled : DEFAULT_INTERVENTION_CONFIG.enabled });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={meta?.title ?? "Intervention"}
      footer={
        <>
          <Button kind="danger" onClick={removeType}>
            Remove
          </Button>
          <Button kind="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" onClick={() => onSave(draft)}>
            Save
          </Button>
        </>
      }
    >
      {isBreath ? (
        <Row label="Duration" hint="This setting is shared across multiple intervention types.">
          <Select<number>
            label="Duration"
            value={draft.durationSeconds}
            options={DURATION_OPTIONS.map((d) => ({ value: d.seconds, label: durationLabel(d.id, d.seconds) }))}
            onChange={(v) => setDraft({ ...draft, durationSeconds: v })}
          />
        </Row>
      ) : null}
      {type === "basicBreath" ? (
        <label {...stylex.props(s.field)}>
          <span {...stylex.props(s.fieldLabel)}>Phrase</span>
          <TextInput label="Phrase" value={draft.phrase} placeholder="Custom breathing reminder..." onChange={(phrase) => setDraft({ ...draft, phrase })} />
          <span>
            Leave empty for “{DEFAULT_PHRASE}”.{" "}
            <button type="button" onClick={() => setDraft({ ...draft, phrase: DEFAULT_PHRASE })} {...stylex.props(s.linkButton)}>
              Default
            </button>
          </span>
        </label>
      ) : null}
      {type === "typeRandomText" ? (
        <>
          <Row label="Text length">
            <Select<number>
              label="Text length"
              value={draft.textLength}
              options={TEXT_LENGTH_OPTIONS.map((o) => ({ value: o.length, label: `${o.id.charAt(0).toUpperCase()}${o.id.slice(1)} (${o.length})` }))}
              onChange={(v) => setDraft({ ...draft, textLength: v })}
            />
          </Row>
          <Row label="Character set / complexity">
            <Select<Charset> label="Character set" wide value={draft.charset} options={CHARSETS.map((c) => ({ value: c, label: CHARSET_LABEL[c] }))} onChange={(v) => setDraft({ ...draft, charset: v })} />
          </Row>
        </>
      ) : null}
    </Modal>
  );
}

/** Full-screen demo of an intervention, inside the dashboard. */
function PreviewLayer({ type, config, onExit }: { type: InterventionType; config: InterventionConfig; onExit: () => void }): React.JSX.Element {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);
  const finish = (): void => setDone(true);
  return (
    <div {...stylex.props(s.previewLayer)} role="dialog" aria-modal="true" aria-label="Intervention preview">
      {type === "basicBreath" ? <BasicBreath config={config} siteName="Example" last24h={3} lastUseTs={Date.now() - 42 * 60_000} onDone={finish} /> : null}
      {type === "minimalBreath" ? <MinimalBreath config={config} onDone={finish} /> : null}
      {type === "typeRandomText" ? <TypeRandomText config={config} siteName="Example" onDone={finish} /> : null}
      <div {...stylex.props(s.previewActions)}>
        <Button kind={done ? "primary" : "secondary"} onClick={onExit}>
          Exit Demo
        </Button>
      </div>
    </div>
  );
}

const s = stylex.create({
  page: { display: "flex", flexDirection: "column", maxWidth: "680px", marginInline: "auto" },
  typeRow: { display: "flex", alignItems: "center", gap: space.lg, padding: space.lg },
  typeRowLine: { borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: color.line },
  typeText: { flex: 1, display: "flex", flexDirection: "column", gap: space.xxs },
  typeTitle: { fontWeight: 700, fontSize: font.md },
  typeDesc: { color: color.textMuted, fontSize: font.sm, lineHeight: 1.45 },
  typeActions: { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: space.sm },
  play: {
    appearance: "none",
    borderWidth: 0,
    width: "44px",
    height: "44px",
    borderRadius: "50%",
    backgroundColor: { default: color.bg, ":hover": color.surfaceHi },
    color: color.accent,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  footnote: { color: color.textMuted, fontSize: font.sm, paddingInline: space.lg, lineHeight: 1.5 },
  diagram: { display: "flex", alignItems: "center", justifyContent: "center", gap: space.sm, flexWrap: "wrap" },
  figure: { margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: space.xs, color: color.textMuted, fontSize: font.sm },
  arrow: { color: color.textFaint, display: "inline-flex", marginBottom: "28px" },
  explain: { color: color.textMuted, fontSize: font.sm, lineHeight: 1.5, marginBottom: 0 },
  siteChipsLabel: { marginBottom: space.sm },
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
  field: { display: "flex", flexDirection: "column", gap: space.xs },
  fieldLabel: { color: color.text, fontWeight: 600 },
  linkButton: { appearance: "none", borderWidth: 0, backgroundColor: "transparent", color: color.accent, cursor: "pointer", padding: 0, fontFamily: font.family, fontSize: font.sm },
  previewLayer: {
    position: "fixed",
    inset: 0,
    zIndex: 50,
    backgroundColor: color.bgDeep,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xl,
    padding: space.xl,
  },
  previewActions: { display: "flex", gap: space.sm },
});
