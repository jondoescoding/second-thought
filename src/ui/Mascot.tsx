/**
 * The Second Thought mascot: a React renderer for the vendored bloub engine (MIT, src/vendor/bloub).
 * Our own look: pebble body, tangerine colour, curious resting face.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BotEngine, type BotFrame } from "../vendor/bloub/engine.ts";
import { EXPRESSION_BY_ID } from "../vendor/bloub/expressions.ts";
import { DEMI_VIEWBOX, RAYON } from "../vendor/bloub/repere.ts";
import { SHAPE_BY_ID, mixHex } from "../vendor/bloub/skins.ts";
import type { StateId } from "../vendor/bloub/states.ts";

export const MASCOT_INK = "#ff8a4c";

export type MascotState = Extract<StateId, "idle" | "thinking" | "wink" | "wide" | "sleep" | "burst" | "orbit" | "alert">;
export type MascotMood = "curieux" | "heureux" | "attentif" | "fier" | "somnolent" | "neutre" | "surpris";

type Props = {
  readonly size: number;
  readonly state?: MascotState;
  readonly mood?: MascotMood;
  readonly paper?: string;
};

export function Mascot({ size, state = "idle", mood = "curieux", paper = "#1c1c1e" }: Props): React.JSX.Element {
  const engineRef = useRef<BotEngine | null>(null);
  const clockRef = useRef(0);
  const reduced = useMemo(() => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  if (engineRef.current === null) {
    engineRef.current = new BotEngine(RAYON, state, SHAPE_BY_ID.get("galet")?.radii ?? null, EXPRESSION_BY_ID.get(mood) ?? null);
  }
  const engine = engineRef.current;
  const [frame, setFrame] = useState<BotFrame>(() => engine.sample(0));
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const maskId = `m${uid}`;

  useEffect(() => {
    engine.setState(state, clockRef.current);
  }, [engine, state]);

  useEffect(() => {
    engine.setExpression(EXPRESSION_BY_ID.get(mood) ?? null, clockRef.current);
  }, [engine, mood]);

  useEffect(() => {
    if (reduced) {
      setFrame(engine.sample(clockRef.current + 1));
      return;
    }
    let raf = 0;
    let last = 0;
    const tick = (ms: number): void => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min((ms - last) / 1000, 0.064) : 0;
      last = ms;
      clockRef.current += dt;
      setFrame(engine.sample(clockRef.current));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, reduced]);

  const VB = DEMI_VIEWBOX;
  const ink = MASCOT_INK;
  return (
    <svg width={size} height={size} viewBox={`${-VB} ${-VB} ${VB * 2} ${VB * 2}`} role="img" aria-label="Second Thought mascot">
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={-VB} y={-VB} width={VB * 2} height={VB * 2}>
          <path d={frame.bodyPath} fill="#fff" />
          {frame.eyes.map((eye, i) => (
            <path key={i} d={eye.d} transform={eye.matrix} opacity={eye.alpha} fill="#000" />
          ))}
          {frame.notch ? <circle cx={frame.notch.x} cy={frame.notch.y} r={frame.notch.r} fill="#000" /> : null}
        </mask>
        {frame.arcs.map((arc) => (
          <linearGradient key={arc.id} id={`${uid}-${arc.id}`} gradientUnits="userSpaceOnUse" x1={arc.grad.x1} y1={arc.grad.y1} x2={arc.grad.x2} y2={arc.grad.y2}>
            {arc.grad.stops.map((c, i) => (
              <stop key={i} offset={i / Math.max(1, arc.grad.stops.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g fill="none" strokeLinecap="round">
        {frame.arcs.map((arc) => (
          <path key={`b${arc.id}`} d={arc.back} stroke={`url(#${uid}-${arc.id})`} strokeWidth={arc.width} opacity={arc.opacity} />
        ))}
      </g>
      {frame.dotsBehind ? <Dots frame={frame} ink={ink} paper={paper} /> : null}
      <g opacity={frame.bodyAlpha}>
        <path d={frame.bodyPath} fill={paper} />
        <g mask={`url(#${maskId})`}>
          <rect x={-VB} y={-VB} width={VB * 2} height={VB * 2} fill={ink} />
        </g>
      </g>
      {!frame.dotsBehind ? <Dots frame={frame} ink={ink} paper={paper} /> : null}
      {frame.notif ? <circle cx={frame.notif.x} cy={frame.notif.y} r={frame.notif.r} fill="#f2c94c" /> : null}
      <g fill="none" strokeLinecap="round">
        {frame.arcs.map((arc) => (
          <path key={`f${arc.id}`} d={arc.front} stroke={`url(#${uid}-${arc.id})`} strokeWidth={arc.width} opacity={arc.opacity} />
        ))}
      </g>
    </svg>
  );
}

function Dots({ frame, ink, paper }: { frame: BotFrame; ink: string; paper: string }): React.JSX.Element {
  return (
    <g>
      {frame.dots.map((dot, i) => {
        const fill = dot.color ?? (dot.depth === undefined ? ink : mixHex(paper, ink, dot.depth));
        return dot.d ? (
          <path key={i} d={dot.d} fill={fill} opacity={dot.opacity} transform={`translate(${dot.x} ${dot.y}) rotate(${dot.rot ?? 0}) scale(${RAYON})`} />
        ) : (
          <circle key={i} cx={dot.x} cy={dot.y} r={dot.r} fill={fill} opacity={dot.opacity} />
        );
      })}
    </g>
  );
}
