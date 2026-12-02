/** Minute picker used by "Always ask", re-interventions and "leave block early". */
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { color, font, motion, radius, space } from "./tokens.stylex.ts";

export function TimePicker({
  maxMinutes,
  allowNoLimit,
  onChange,
  initial = 5,
}: {
  /** 0 = no upper bound offered; the slider then runs to 60 minutes. */
  maxMinutes: number;
  allowNoLimit: boolean;
  onChange: (minutes: number | null) => void;
  initial?: number;
}): React.JSX.Element {
  const top = maxMinutes > 0 ? maxMinutes : 60;
  const steps = allowNoLimit ? top + 1 : top;
  const [value, setValue] = useState(Math.min(initial, top));
  const noLimit = allowNoLimit && value > top;
  const label = noLimit ? "No limit" : `${value} minute${value === 1 ? "" : "s"}`;
  const fill = ((value - 1) / Math.max(1, steps - 1)) * 100;
  return (
    <div {...stylex.props(s.wrap)}>
      <div {...stylex.props(s.value)}>{label}</div>
      <input
        type="range"
        min={1}
        max={steps}
        step={1}
        value={value}
        aria-label="Minutes"
        onChange={(e) => {
          const next = Number(e.currentTarget.value);
          setValue(next);
          onChange(allowNoLimit && next > top ? null : next);
        }}
        style={{ background: `linear-gradient(90deg, ${"#ff8a4c"} ${fill}%, rgba(255,138,76,0.18) ${fill}%)` }}
        {...stylex.props(s.range)}
      />
      <div {...stylex.props(s.scale)}>
        <span>1 min</span>
        <span>{allowNoLimit ? "No limit" : `${top} min`}</span>
      </div>
    </div>
  );
}

const s = stylex.create({
  wrap: { display: "flex", flexDirection: "column", alignItems: "stretch", gap: space.sm, width: "min(460px, calc(100vw - 48px))" },
  value: { fontSize: font.xl, fontWeight: 700, color: color.text, textAlign: "center", fontVariantNumeric: "tabular-nums" },
  range: {
    appearance: "none",
    width: "100%",
    height: "28px",
    borderRadius: radius.pill,
    outline: { default: "none", ":focus-visible": `2px solid ${color.accent}` },
    outlineOffset: "3px",
    cursor: "grab",
    "::-webkit-slider-thumb": {
      appearance: "none",
      width: "28px",
      height: "28px",
      borderRadius: "50%",
      backgroundColor: "#fff",
      boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
      transitionProperty: "transform",
      transitionDuration: motion.press,
      transitionTimingFunction: motion.easeOut,
    },
  },
  scale: { display: "flex", justifyContent: "space-between", fontSize: font.xs, color: color.textFaint },
});
