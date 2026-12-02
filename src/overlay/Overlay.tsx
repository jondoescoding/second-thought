/** Full-page overlay shown on target sites: interventions, time picker, reminders and blocks. */
import * as stylex from "@stylexjs/stylex";
import { useCallback, useEffect, useReducer, useState } from "react";
import { browser } from "wxt/browser";
import type { ToBackground, ToPage } from "../lib/messages.ts";
import type { InterventionConfig, InterventionType } from "../lib/schemas.ts";
import { Button } from "../ui/kit.tsx";
import { Mascot } from "../ui/Mascot.tsx";
import { TimePicker } from "../ui/TimePicker.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";
import { BasicBreath, MinimalBreath, TypeRandomText } from "./exercises.tsx";
import { INITIAL, transition, type OverlayEvent, type OverlayState } from "./machine.ts";

export type OverlayHandle = { readonly push: (msg: ToPage) => void };

function send(message: ToBackground): void {
  browser.runtime.sendMessage(message).catch(() => undefined);
}

/** Effects belong to (state, event) pairs, so they live next to the machine but outside it. */
function runEffect({ state, event }: { state: OverlayState; event: OverlayEvent }): void {
  switch (state.kind) {
    case "intervention":
      if (event.kind === "continue" && state.msg.prompt === "none") send({ kind: "continue", host: state.msg.site.host, attemptTs: state.msg.attemptTs, minutes: null });
      if (event.kind === "prevent") send({ kind: "prevent", host: state.msg.site.host, attemptTs: state.msg.attemptTs });
      return;
    case "durationPrompt":
      if (event.kind === "minutesPicked") send({ kind: "continue", host: state.site.host, attemptTs: state.attemptTs, minutes: event.minutes });
      if (event.kind === "prevent") send({ kind: "prevent", host: state.site.host, attemptTs: state.attemptTs });
      return;
    case "reminder":
      if (event.kind === "reminderIntervention") send({ kind: "check", url: location.href, source: "reminder" });
      if (event.kind === "prevent") send({ kind: "prevent", host: state.site.host, attemptTs: null });
      return;
    case "blocked":
    case "leaveBlockIntervention":
      if (event.kind === "prevent") send({ kind: "prevent", host: state.msg.site.host, attemptTs: null });
      return;
    case "leaveBlockPrompt":
      if (event.kind === "minutesPicked") {
        const blockIds = state.msg.blocks.filter((x) => !x.strict).map((x) => x.blockId);
        browser.runtime
          .sendMessage({ kind: "leaveBlocks", blockIds, minutes: event.minutes } satisfies ToBackground)
          .then(() => send({ kind: "check", url: location.href, source: "navigation" }))
          .catch(() => undefined);
      }
      return;
    case "hidden":
    case "closing":
    case "blocksCleared":
      return;
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

export function Overlay({ register, onVisibleChange }: { register: (handle: OverlayHandle) => void; onVisibleChange: (visible: boolean) => void }): React.JSX.Element | null {
  const [state, rawDispatch] = useReducer((s: OverlayState, e: OverlayEvent) => transition({ state: s, event: e }), INITIAL);
  const dispatch = useCallback(
    (event: OverlayEvent) => {
      runEffect({ state, event });
      rawDispatch(event);
    },
    [state],
  );

  useEffect(() => {
    register({ push: (msg) => rawDispatch({ kind: "received", msg }) });
  }, [register]);

  const visible = state.kind !== "hidden";
  useEffect(() => onVisibleChange(visible), [visible, onVisibleChange]);

  useEffect(() => {
    if (state.kind !== "blocksCleared") return;
    const id = setTimeout(() => send({ kind: "check", url: location.href, source: "leftAllBlocks" }), 1800);
    return () => clearTimeout(id);
  }, [state.kind]);

  if (!visible) return null;
  return (
    <div {...stylex.props(o.root)} role="dialog" aria-modal="true" aria-label="Second Thought">
      <div {...stylex.props(o.brand)}>
        <img src={browser.runtime.getURL("/art/logo.png")} alt="" width={22} height={22} {...stylex.props(o.logo)} />
        Second Thought
      </div>
      <div {...stylex.props(o.stage)} key={state.kind}>
        <Screen state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Exercise({ type, config, siteName, last24h, lastUseTs, onDone }: { type: InterventionType; config: InterventionConfig; siteName: string | null; last24h: number | null; lastUseTs: number | null; onDone: () => void }): React.JSX.Element {
  switch (type) {
    case "basicBreath":
      return <BasicBreath config={config} siteName={siteName} last24h={last24h} lastUseTs={lastUseTs} onDone={onDone} />;
    case "minimalBreath":
      return <MinimalBreath config={config} onDone={onDone} />;
    case "typeRandomText":
      return <TypeRandomText config={config} siteName={siteName} onDone={onDone} />;
    default: {
      const _exhaustive: never = type;
      return _exhaustive;
    }
  }
}

function Choices({ show, primary, secondary }: { show: boolean; primary: { label: string; onClick: () => void }; secondary: { label: string; onClick: () => void } }): React.JSX.Element {
  return (
    <div {...stylex.props(o.choices, show ? o.choicesIn : o.choicesOut)} aria-hidden={!show}>
      <Button kind="primary" full onClick={primary.onClick} disabled={!show}>
        {primary.label}
      </Button>
      <Button kind="ghost" full onClick={secondary.onClick} disabled={!show}>
        {secondary.label}
      </Button>
    </div>
  );
}

function Screen({ state, dispatch }: { state: OverlayState; dispatch: (e: OverlayEvent) => void }): React.JSX.Element | null {
  const [minutes, setMinutes] = useState<number | null>(5);
  switch (state.kind) {
    case "hidden":
      return null;
    case "closing":
      return (
        <div {...stylex.props(o.center)}>
          <Mascot size={160} state="burst" mood="heureux" paper="#1c1c1e" />
          <h1 {...stylex.props(o.h1)}>Good call.</h1>
        </div>
      );
    case "intervention": {
      const name = state.msg.site.name;
      const done = (): void => dispatch({ kind: "exerciseDone" });
      return (
        <div {...stylex.props(o.center)}>
          <Exercise type={state.msg.interventionType} config={state.msg.config} siteName={name} last24h={state.msg.last24h} lastUseTs={state.msg.lastUseTs} onDone={done} />
          <Choices
            show={state.done || state.msg.interventionType === "typeRandomText"}
            primary={{ label: `I don’t want to open ${name}`, onClick: () => dispatch({ kind: "prevent" }) }}
            secondary={{ label: `Continue to ${name}`, onClick: () => dispatch({ kind: "continue" }) }}
          />
        </div>
      );
    }
    case "durationPrompt": {
      const name = state.site.name;
      return (
        <div {...stylex.props(o.center)}>
          <Mascot size={120} state="idle" mood="curieux" paper="#1c1c1e" />
          <h1 {...stylex.props(o.h1)}>How much time do you need on {name}?</h1>
          <p {...stylex.props(o.helper)}>Be realistic – give yourself the time you need to complete the task in mind.</p>
          <TimePicker maxMinutes={state.maxMinutes} allowNoLimit={state.allowNoLimit} onChange={setMinutes} />
          <Choices
            show
            primary={{ label: `I don’t want to open ${name}`, onClick: () => dispatch({ kind: "prevent" }) }}
            secondary={{ label: `Continue to ${name}`, onClick: () => dispatch({ kind: "minutesPicked", minutes }) }}
          />
        </div>
      );
    }
    case "reminder": {
      const name = state.site.name;
      return (
        <div {...stylex.props(o.center)}>
          <Mascot size={150} state="alert" mood="surpris" paper="#1c1c1e" />
          <h1 {...stylex.props(o.h1)}>Do you still need {name}?</h1>
          <p {...stylex.props(o.helper)}>You’ll need to go through another intervention to unlock {name} again.</p>
          <Choices show primary={{ label: "Close", onClick: () => dispatch({ kind: "prevent" }) }} secondary={{ label: "Intervention", onClick: () => dispatch({ kind: "reminderIntervention" }) }} />
        </div>
      );
    }
    case "blocked":
      return <BlockedScreen state={state} dispatch={dispatch} />;
    case "leaveBlockIntervention": {
      const blockName = state.msg.blocks.map((b) => b.name).join(" + ");
      return (
        <div {...stylex.props(o.center)}>
          <h1 {...stylex.props(o.h1)}>Do you really need {state.msg.site.name} right now?</h1>
          <p {...stylex.props(o.helper)}>Consider why you set up {blockName} in the first place.</p>
          <Exercise type={state.msg.interventionType} config={state.msg.config} siteName={null} last24h={null} lastUseTs={null} onDone={() => dispatch({ kind: "exerciseDone" })} />
          <Choices
            show={state.done || state.msg.interventionType === "typeRandomText"}
            primary={{ label: `Keep ${blockName} active`, onClick: () => dispatch({ kind: "keepBlock" }) }}
            secondary={{ label: `Leave ${blockName}`, onClick: () => dispatch({ kind: "leaveBlock" }) }}
          />
        </div>
      );
    }
    case "leaveBlockPrompt": {
      const blockName = state.msg.blocks.map((b) => b.name).join(" + ");
      return (
        <div {...stylex.props(o.center)}>
          <h1 {...stylex.props(o.h1)}>How long do you want to leave {blockName} for?</h1>
          <p {...stylex.props(o.helper)}>Be mindful – give yourself the time you need, but stick to your intentions.</p>
          <TimePicker maxMinutes={60} allowNoLimit={false} onChange={setMinutes} />
          <Choices
            show
            primary={{ label: `Leave for ${minutes ?? 5} min`, onClick: () => dispatch({ kind: "minutesPicked", minutes: minutes ?? 5 }) }}
            secondary={{ label: "Quit session", onClick: () => dispatch({ kind: "minutesPicked", minutes: null }) }}
          />
        </div>
      );
    }
    case "blocksCleared":
      return (
        <div {...stylex.props(o.center)}>
          <Mascot size={150} state="wink" mood="heureux" paper="#1c1c1e" />
          <h1 {...stylex.props(o.h1)}>No blocks are active anymore</h1>
          <p {...stylex.props(o.helper)}>You will now automatically continue to {state.site.name}.</p>
        </div>
      );
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

function timeLeft(endsAt: number | null): string | null {
  if (endsAt === null) return null;
  const minutes = Math.max(0, Math.ceil((endsAt - Date.now()) / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} hr ${m} min` : `${m} min`;
}

function BlockedScreen({ state, dispatch }: { state: Extract<OverlayState, { kind: "blocked" }>; dispatch: (e: OverlayEvent) => void }): React.JSX.Element {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  const leavable = state.msg.blocks.filter((b) => !b.strict);
  const ends = state.msg.blocks.map((b) => b.endsAt);
  const latest = ends.includes(null) ? null : Math.max(...ends.filter((e): e is number => e !== null));
  const left = timeLeft(latest);
  const blockName = leavable.map((b) => b.name).join(" + ");
  return (
    <div {...stylex.props(o.center)}>
      <img src={browser.runtime.getURL("/art/blocked.webp")} alt="" width={360} height={270} {...stylex.props(o.art)} />
      <h1 {...stylex.props(o.h1, o.big)}>Blocked</h1>
      <p {...stylex.props(o.helper)}>You have currently blocked {state.msg.site.name}.</p>
      {left ? (
        <p {...stylex.props(o.timeLeft)}>
          {left} <span {...stylex.props(o.timeLeftSuffix)}>left</span>
        </p>
      ) : null}
      <p {...stylex.props(o.helper)}>Focus on your task. Or take a little break. Opening websites won’t help.</p>
      <div {...stylex.props(o.choices, o.choicesIn)}>
        <Button kind="primary" full onClick={() => dispatch({ kind: "prevent" })}>
          Close
        </Button>
        {leavable.length > 0 ? (
          <Button kind="ghost" full onClick={() => dispatch({ kind: "leaveBlock" })}>
            Leave {blockName}
          </Button>
        ) : (
          <p {...stylex.props(o.strict)}>You cannot leave {state.msg.blocks.map((b) => b.name).join(" + ")} early, as strict mode is enabled.</p>
        )}
      </div>
    </div>
  );
}

const fadeUp = stylex.keyframes({ from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "translateY(0)" } });

const o = stylex.create({
  root: {
    position: "fixed",
    inset: 0,
    zIndex: 2147483647,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.bg,
    color: color.text,
    fontFamily: font.family,
    fontSize: font.md,
    lineHeight: 1.5,
    overflowY: "auto",
    WebkitFontSmoothing: "antialiased",
  },
  brand: {
    position: "absolute",
    top: space.lg,
    left: space.lg,
    display: "flex",
    alignItems: "center",
    gap: space.xs,
    fontSize: font.sm,
    fontWeight: 700,
    color: color.textMuted,
    letterSpacing: "-0.01em",
  },
  logo: { borderRadius: "6px" },
  stage: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    paddingBlock: space.xxl,
    paddingInline: space.lg,
    boxSizing: "border-box",
    animationName: fadeUp,
    animationDuration: motion.base,
    animationTimingFunction: motion.easeOut,
    animationFillMode: "both",
  },
  center: { display: "flex", flexDirection: "column", alignItems: "center", gap: space.md, textAlign: "center", maxWidth: "640px", width: "100%" },
  h1: { margin: 0, fontSize: font.xl, fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.2 },
  big: { fontSize: font.xxl },
  helper: { margin: 0, fontSize: font.md, color: color.textMuted, maxWidth: "480px", whiteSpace: "pre-line" },
  art: { width: "min(360px, 70vw)", height: "auto", borderRadius: radius.lg },
  timeLeft: { margin: 0, fontSize: font.xxl, fontWeight: 700, color: color.accent, fontVariantNumeric: "tabular-nums" },
  timeLeftSuffix: { fontSize: font.lg, color: color.textMuted, fontWeight: 500 },
  choices: {
    display: "flex",
    flexDirection: "column",
    gap: space.xs,
    width: "min(380px, 100%)",
    marginTop: space.lg,
    transitionProperty: "opacity, transform",
    transitionDuration: motion.base,
    transitionTimingFunction: motion.easeOut,
  },
  choicesIn: { opacity: 1, transform: "translateY(0)" },
  choicesOut: { opacity: 0, transform: "translateY(6px)", pointerEvents: "none" },
  strict: { margin: 0, marginTop: space.xs, fontSize: font.sm, color: color.textFaint },
});
