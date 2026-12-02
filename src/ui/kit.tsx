/** Shared controls for the dashboard, popup and overlay. StyleX only. */
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, type ReactNode } from "react";
import { color, font, motion, radius, space } from "./tokens.stylex.ts";
import "./shared.css";

/* ------------------------------------------------------------------ Button */

export type ButtonKind = "primary" | "secondary" | "ghost" | "danger" | "pill";

export function Button({
  kind = "secondary",
  children,
  onClick,
  disabled = false,
  type = "button",
  full = false,
  icon,
  title,
}: {
  kind?: ButtonKind;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  full?: boolean;
  icon?: ReactNode;
  title?: string | undefined;
}): React.JSX.Element {
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} {...stylex.props(btn.base, btn[kind], full && btn.full, disabled && btn.disabled)}>
      {icon}
      {children}
    </button>
  );
}

const btn = stylex.create({
  base: {
    appearance: "none",
    borderWidth: 0,
    borderStyle: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    fontFamily: font.family,
    fontSize: font.sm,
    fontWeight: 600,
    lineHeight: 1.2,
    paddingBlock: "10px",
    paddingInline: space.md,
    borderRadius: radius.pill,
    cursor: "pointer",
    whiteSpace: "nowrap",
    transitionProperty: "transform, background-color, opacity",
    transitionDuration: motion.press,
    transitionTimingFunction: motion.easeOut,
    transform: { default: "scale(1)", ":active": "scale(0.97)" },
    outline: { default: "none", ":focus-visible": `2px solid ${color.accent}` },
    outlineOffset: "2px",
  },
  primary: {
    backgroundColor: { default: color.accent, ":hover": color.accentHover },
    color: color.onAccent,
  },
  secondary: {
    backgroundColor: { default: color.surfaceHi, ":hover": color.surfacePress },
    color: color.text,
  },
  ghost: {
    backgroundColor: { default: "transparent", ":hover": color.surfaceHi },
    color: color.textMuted,
  },
  danger: {
    backgroundColor: { default: color.dangerSoft, ":hover": "rgba(255,107,107,0.24)" },
    color: color.danger,
  },
  pill: {
    backgroundColor: { default: color.surface, ":hover": color.surfaceHi },
    color: color.text,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.line,
  },
  full: { width: "100%", paddingBlock: "14px", fontSize: font.md },
  disabled: { opacity: 0.4, cursor: "not-allowed", transform: "none" },
});

/* ------------------------------------------------------------------ Card + rows */

export function Card({ children, pad = true }: { children: ReactNode; pad?: boolean }): React.JSX.Element {
  return <div {...stylex.props(card.base, pad && card.pad)}>{children}</div>;
}

export function SectionLabel({ children }: { children: ReactNode }): React.JSX.Element {
  return <div {...stylex.props(card.label)}>{children}</div>;
}

export function Row({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }): React.JSX.Element {
  return (
    <div {...stylex.props(card.row)}>
      <div {...stylex.props(card.rowText)}>
        <div {...stylex.props(card.rowLabel)}>{label}</div>
        {hint ? <div {...stylex.props(card.rowHint)}>{hint}</div> : null}
      </div>
      <div {...stylex.props(card.rowControl)}>{children}</div>
    </div>
  );
}

export function Divider(): React.JSX.Element {
  return <div {...stylex.props(card.divider)} />;
}

const card = stylex.create({
  base: { backgroundColor: color.surface, borderRadius: radius.lg, overflow: "hidden" },
  pad: { padding: space.lg },
  label: {
    fontSize: font.xs,
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: color.textMuted,
    paddingInline: space.lg,
    marginBottom: space.sm,
    marginTop: space.xl,
  },
  row: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, minHeight: "52px" },
  rowText: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 },
  rowLabel: { fontSize: font.md, color: color.text },
  rowHint: { fontSize: font.sm, color: color.textMuted },
  rowControl: { flexShrink: 0, display: "flex", alignItems: "center", gap: space.xs },
  divider: { height: "1px", backgroundColor: color.line, marginBlock: space.md },
});

/* ------------------------------------------------------------------ Badge */

export type BadgeTone = "accent" | "yellow" | "blue" | "muted" | "danger";

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }): React.JSX.Element {
  return <span {...stylex.props(badge.base, badge[tone])}>{children}</span>;
}

const badge = stylex.create({
  base: {
    display: "inline-flex",
    alignItems: "center",
    fontSize: font.xs,
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    paddingBlock: "3px",
    paddingInline: "8px",
    borderRadius: "6px",
    lineHeight: 1.3,
  },
  accent: { backgroundColor: color.accentSoft, color: color.accent },
  yellow: { backgroundColor: color.yellowSoft, color: color.yellow },
  blue: { backgroundColor: color.blueSoft, color: color.blue },
  muted: { backgroundColor: color.surfaceHi, color: color.textMuted },
  danger: { backgroundColor: color.dangerSoft, color: color.danger },
});

/* ------------------------------------------------------------------ Toggle */

export function Toggle({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      {...stylex.props(toggle.track, checked && toggle.on, disabled && btn.disabled)}
    >
      <span {...stylex.props(toggle.thumb, checked && toggle.thumbOn)} />
    </button>
  );
}

const toggle = stylex.create({
  track: {
    appearance: "none",
    borderWidth: 0,
    position: "relative",
    width: "52px",
    height: "32px",
    borderRadius: radius.pill,
    backgroundColor: "#5a5a5e",
    cursor: "pointer",
    padding: 0,
    transitionProperty: "background-color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
    outline: { default: "none", ":focus-visible": `2px solid ${color.accent}` },
    outlineOffset: "2px",
  },
  on: { backgroundColor: color.accent },
  thumb: {
    position: "absolute",
    top: "3px",
    left: "3px",
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    backgroundColor: "#fff",
    boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
    transform: "translateX(0)",
    transitionProperty: "transform",
    transitionDuration: motion.fast,
    transitionTimingFunction: motion.easeOut,
  },
  thumbOn: { transform: "translateX(20px)" },
});

/* ------------------------------------------------------------------ Select */

export type SelectOption<T extends string | number> = { readonly value: T; readonly label: string };

export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
  disabled = false,
  wide = false,
}: {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (next: T) => void;
  label: string;
  disabled?: boolean;
  wide?: boolean;
}): React.JSX.Element {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <span {...stylex.props(select.wrap, wide && select.wide)}>
      <select
        aria-label={label}
        value={index}
        disabled={disabled}
        onChange={(e) => {
          const picked = options[Number(e.currentTarget.value)];
          if (picked) onChange(picked.value);
        }}
        {...stylex.props(select.base)}
      >
        {options.map((o, i) => (
          <option key={String(o.value)} value={i}>
            {o.label}
          </option>
        ))}
      </select>
      <span aria-hidden {...stylex.props(select.caret)}>
        ▾
      </span>
    </span>
  );
}

const select = stylex.create({
  wrap: { position: "relative", display: "inline-flex", minWidth: "220px" },
  wide: { minWidth: "320px" },
  base: {
    appearance: "none",
    width: "100%",
    fontFamily: font.family,
    fontSize: font.sm,
    color: color.text,
    backgroundColor: color.bg,
    borderWidth: 0,
    borderRadius: radius.md,
    paddingBlock: "14px",
    paddingLeft: space.md,
    paddingRight: "40px",
    cursor: "pointer",
    outline: { default: "none", ":focus-visible": `2px solid ${color.accent}` },
  },
  caret: { position: "absolute", right: space.md, top: "50%", transform: "translateY(-50%)", color: color.textMuted, pointerEvents: "none", fontSize: font.sm },
});

/* ------------------------------------------------------------------ TextInput */

export function TextInput({
  value,
  onChange,
  placeholder,
  label,
  autoFocus = false,
  onEnter,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  label: string;
  autoFocus?: boolean;
  onEnter?: () => void;
}): React.JSX.Element {
  return (
    <input
      aria-label={label}
      value={value}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) onEnter();
      }}
      {...stylex.props(input.base)}
    />
  );
}

const input = stylex.create({
  base: {
    width: "100%",
    boxSizing: "border-box",
    fontFamily: font.family,
    fontSize: font.md,
    color: color.text,
    backgroundColor: color.bg,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: { default: color.line, ":focus": color.accent },
    borderRadius: radius.md,
    paddingBlock: "12px",
    paddingInline: space.md,
    outline: "none",
    "::placeholder": { color: color.textFaint },
  },
});

/* ------------------------------------------------------------------ Modal */

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }): React.JSX.Element | null {
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      {...stylex.props(modal.dialog)}
    >
      {open ? (
        <div {...stylex.props(modal.body)}>
          <div {...stylex.props(modal.title)}>{title}</div>
          <div {...stylex.props(modal.content)}>{children}</div>
          {footer ? <div {...stylex.props(modal.footer)}>{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}

const modal = stylex.create({
  dialog: {
    borderWidth: 0,
    padding: 0,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    color: color.text,
    width: "min(560px, calc(100vw - 32px))",
    maxHeight: "calc(100vh - 64px)",
    boxShadow: "0 24px 80px rgba(0,0,0,0.5)",
    opacity: 1,
    transform: "scale(1)",
    transitionProperty: "opacity, transform, display, overlay",
    transitionDuration: motion.base,
    transitionTimingFunction: motion.easeOut,
    transitionBehavior: "allow-discrete",
    "@starting-style": { opacity: 0, transform: "scale(0.96)" },
    "::backdrop": { backgroundColor: color.scrim },
  },
  body: { display: "flex", flexDirection: "column", gap: space.lg, padding: space.xl, fontFamily: font.family },
  title: { fontSize: font.lg, fontWeight: 700 },
  content: { display: "flex", flexDirection: "column", gap: space.md, fontSize: font.sm, color: color.textMuted, lineHeight: 1.5 },
  footer: { display: "flex", justifyContent: "flex-end", gap: space.sm, flexWrap: "wrap" },
});

/* ------------------------------------------------------------------ Callout */

export function Callout({ title, children, icon, onDismiss }: { title: ReactNode; children: ReactNode; icon?: ReactNode; onDismiss?: () => void }): React.JSX.Element {
  return (
    <div {...stylex.props(callout.base)}>
      <div {...stylex.props(callout.head)}>
        <span {...stylex.props(callout.title)}>
          {icon}
          {title}
        </span>
        {onDismiss ? (
          <button type="button" aria-label="Don’t show again" title="Don’t show again" onClick={onDismiss} {...stylex.props(callout.dismiss)}>
            ✕
          </button>
        ) : null}
      </div>
      <div {...stylex.props(callout.body)}>{children}</div>
    </div>
  );
}

const callout = stylex.create({
  base: {
    backgroundColor: color.warnBg,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.warnLine,
    borderRadius: radius.lg,
    padding: space.md,
    paddingInline: space.lg,
    color: color.warnText,
  },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  title: { display: "inline-flex", alignItems: "center", gap: space.xs, fontWeight: 700, fontSize: font.md },
  body: { marginTop: space.xs, fontSize: font.sm, lineHeight: 1.5 },
  dismiss: { appearance: "none", borderWidth: 0, backgroundColor: "transparent", color: color.warnText, cursor: "pointer", fontSize: font.sm, opacity: { default: 0.7, ":hover": 1 } },
});
