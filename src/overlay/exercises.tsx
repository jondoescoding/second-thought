/** The intervention exercises. Each calls onDone once the person has finished it. */
import * as stylex from "@stylexjs/stylex";
import { useEffect, useMemo, useRef, useState } from "react";
import { randomText } from "../lib/random-text.ts";
import type { InterventionConfig } from "../lib/schemas.ts";
import { formatAgo } from "../lib/stats.ts";
import { Mascot } from "../ui/Mascot.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";

const CYCLE_SECONDS = 8;

/** Breath phases: one in/out cycle per 8 s, or one shorter cycle when the whole exercise is shorter. */
function useBreath(durationSeconds: number): { readonly phase: "in" | "out"; readonly cycle: number; readonly elapsed: number } {
  const cycle = Math.min(CYCLE_SECONDS, durationSeconds);
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setElapsed((performance.now() - start) / 1000), 100);
    return () => clearInterval(id);
  }, []);
  const phase = elapsed % cycle < cycle / 2 ? "in" : "out";
  return { phase, cycle, elapsed };
}

function useDoneAfter({ seconds, onDone }: { seconds: number; onDone: () => void }): void {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = setTimeout(() => done.current(), seconds * 1000);
    return () => clearTimeout(id);
  }, [seconds]);
}

function BreathingMascot({ phase, cycle, size }: { phase: "in" | "out"; cycle: number; size: number }): React.JSX.Element {
  return (
    <div {...stylex.props(b.mascot)} style={{ transform: `scale(${phase === "in" ? 1.18 : 0.86})`, transitionDuration: `${cycle / 2}s` }}>
      <Mascot size={size} mood={phase === "in" ? "attentif" : "somnolent"} paper="#1c1c1e" />
    </div>
  );
}

function ProgressBar({ seconds }: { seconds: number }): React.JSX.Element {
  return (
    <div {...stylex.props(b.track)}>
      <div {...stylex.props(b.fill)} style={{ animationDuration: `${seconds}s` }} />
    </div>
  );
}

export function BasicBreath({
  config,
  siteName,
  last24h,
  lastUseTs,
  onDone,
}: {
  config: InterventionConfig;
  siteName: string | null;
  last24h: number | null;
  lastUseTs: number | null;
  onDone: () => void;
}): React.JSX.Element {
  const { phase, cycle } = useBreath(config.durationSeconds);
  useDoneAfter({ seconds: config.durationSeconds, onDone });
  return (
    <div {...stylex.props(b.column)}>
      <BreathingMascot phase={phase} cycle={cycle} size={200} />
      <p {...stylex.props(b.phrase)}>{config.phrase.trim().length > 0 ? config.phrase : "It’s time to take a deep breath…"}</p>
      <p {...stylex.props(b.phase)}>{phase === "in" ? "Breathe in" : "Breathe out"}</p>
      <ProgressBar seconds={config.durationSeconds} />
      {siteName !== null && last24h !== null ? (
        <div {...stylex.props(b.stats)}>
          <span {...stylex.props(b.statNumber)}>{last24h}</span>
          <span>
            attempt{last24h === 1 ? "" : "s"} to open {siteName} within the last 24h.
            {lastUseTs !== null ? ` Last use: ${formatAgo({ ts: lastUseTs, now: Date.now() })} ago.` : ""}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function MinimalBreath({ config, onDone }: { config: InterventionConfig; onDone: () => void }): React.JSX.Element {
  const { phase, cycle } = useBreath(config.durationSeconds);
  useDoneAfter({ seconds: config.durationSeconds, onDone });
  return (
    <div {...stylex.props(b.column)}>
      <BreathingMascot phase={phase} cycle={cycle} size={240} />
    </div>
  );
}

export function TypeRandomText({ config, siteName, onDone }: { config: InterventionConfig; siteName: string | null; onDone: () => void }): React.JSX.Element {
  const [target, setTarget] = useState(() => randomText({ length: config.textLength, charset: config.charset }));
  const [typed, setTyped] = useState("");
  const [mistake, setMistake] = useState(false);
  const [passed, setPassed] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => inputRef.current?.focus(), [target]);
  useEffect(() => {
    if (!passed) return;
    const id = setTimeout(onDone, 1200);
    return () => clearTimeout(id);
  }, [passed, onDone]);
  const submit = (): void => {
    if (typed === target) {
      setPassed(true);
      return;
    }
    setMistake(true);
    setTyped("");
    setTarget(randomText({ length: config.textLength, charset: config.charset }));
  };
  const chars = useMemo(() => [...target], [target]);
  return (
    <div {...stylex.props(b.column)}>
      <Mascot size={120} state={passed ? "wink" : "thinking"} mood="attentif" paper="#1c1c1e" />
      <p {...stylex.props(b.title)}>{siteName ? `Type text to continue to ${siteName}:` : "Type text to continue:"}</p>
      <div {...stylex.props(b.target)} aria-label={`Text to type: ${target}`}>
        {chars.map((c, i) => (
          <span key={i} {...stylex.props(b.char, typed.length > i && (typed[i] === c ? b.charOk : b.charBad))}>
            {c}
          </span>
        ))}
      </div>
      {passed ? (
        <p {...stylex.props(b.phase)}>{siteName ? `You will now continue to ${siteName}.` : "You will now continue."}</p>
      ) : (
        <>
          <input
            ref={inputRef}
            value={typed}
            maxLength={target.length}
            spellCheck={false}
            autoComplete="off"
            aria-label="Type the text"
            onPaste={(e) => e.preventDefault()}
            onChange={(e) => {
              setTyped(e.currentTarget.value);
              setMistake(false);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") submit();
            }}
            {...stylex.props(b.input)}
          />
          <p {...stylex.props(mistake ? b.mistake : b.hint)}>{mistake ? "Oops, you made a mistake. Try again!" : "You only have one try. If you’re wrong, a new random text appears."}</p>
        </>
      )}
    </div>
  );
}

const grow = stylex.keyframes({ from: { transform: "scaleX(0)" }, to: { transform: "scaleX(1)" } });

const b = stylex.create({
  column: { display: "flex", flexDirection: "column", alignItems: "center", gap: space.md, textAlign: "center" },
  mascot: { transitionProperty: "transform", transitionTimingFunction: motion.easeInOut, willChange: "transform", marginBottom: space.lg },
  phrase: { margin: 0, fontSize: font.xl, fontWeight: 600, color: color.text, maxWidth: "520px", lineHeight: 1.3 },
  phase: { margin: 0, fontSize: font.md, color: color.textMuted },
  title: { margin: 0, fontSize: font.lg, fontWeight: 600, color: color.text },
  track: { width: "min(320px, 70vw)", height: "4px", borderRadius: radius.pill, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden", marginTop: space.sm },
  fill: {
    height: "100%",
    backgroundColor: color.accent,
    transformOrigin: "left center",
    animationName: grow,
    animationTimingFunction: "linear",
    animationFillMode: "forwards",
  },
  stats: { display: "flex", alignItems: "center", gap: space.sm, marginTop: space.lg, fontSize: font.sm, color: color.textMuted, maxWidth: "460px", textAlign: "left" },
  statNumber: { fontSize: font.xxl, fontWeight: 700, color: color.accent, fontVariantNumeric: "tabular-nums" },
  target: { display: "flex", gap: "2px", fontFamily: font.mono, fontSize: "34px", letterSpacing: "0.04em", color: color.text, userSelect: "none", flexWrap: "wrap", justifyContent: "center" },
  char: { color: color.text, transitionProperty: "color", transitionDuration: motion.fast, transitionTimingFunction: "ease" },
  charOk: { color: color.accent },
  charBad: { color: color.danger },
  input: {
    width: "min(420px, 80vw)",
    boxSizing: "border-box",
    fontFamily: font.mono,
    fontSize: "24px",
    textAlign: "center",
    letterSpacing: "0.06em",
    color: color.text,
    backgroundColor: color.surface,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: { default: color.line, ":focus": color.accent },
    borderRadius: radius.md,
    paddingBlock: space.sm,
    outline: "none",
  },
  hint: { margin: 0, fontSize: font.sm, color: color.textFaint },
  mistake: { margin: 0, fontSize: font.sm, color: color.danger },
});
