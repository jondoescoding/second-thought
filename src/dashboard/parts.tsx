import * as stylex from "@stylexjs/stylex";
import { useState, type ReactNode } from "react";
import { browser } from "wxt/browser";
import { faviconUrl } from "../lib/catalog.ts";
import type { TimingKind } from "../lib/schemas.ts";
import { Badge } from "../ui/kit.tsx";
import { IconGlobe } from "../ui/icons.tsx";
import { color, font, radius, space } from "../ui/tokens.stylex.ts";

export function PageHeader({ title, description, action }: { title: string; description: ReactNode; action?: ReactNode }): React.JSX.Element {
  return (
    <div {...stylex.props(p.header)}>
      <div>
        <h1 {...stylex.props(p.title)}>{title}</h1>
        <p {...stylex.props(p.description)}>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Favicon({ host, size = 36 }: { host: string; size?: number }): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span {...stylex.props(p.faviconFallback)} style={{ width: size, height: size }}>
        <IconGlobe size={size * 0.6} />
      </span>
    );
  }
  return (
    <img
      src={faviconUrl({ host, extensionBase: browser.runtime.getURL("/") })}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      {...stylex.props(p.favicon)}
    />
  );
}

export function TimingBadge({ timing, enabled }: { timing: TimingKind; enabled: boolean }): React.JSX.Element | null {
  if (!enabled) return <Badge tone="muted">Disabled</Badge>;
  switch (timing) {
    case "immediately":
      return null;
    case "delayed":
      return <Badge tone="yellow">Delayed</Badge>;
    case "alwaysAsk":
      return <Badge tone="blue">Always ask</Badge>;
    default: {
      const _exhaustive: never = timing;
      return _exhaustive;
    }
  }
}

const ART = { "empty-overview.webp": "/art/empty-overview.webp", "empty-block.webp": "/art/empty-block.webp" } as const;

export function EmptyState({ art, title, children }: { art: keyof typeof ART; title: string; children: ReactNode }): React.JSX.Element {
  return (
    <div {...stylex.props(p.empty)}>
      <img src={browser.runtime.getURL(ART[art])} alt="" width={420} height={315} {...stylex.props(p.emptyArt)} />
      <div {...stylex.props(p.emptyTitle)}>{title}</div>
      <div {...stylex.props(p.emptyText)}>{children}</div>
    </div>
  );
}

const p = stylex.create({
  header: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: space.lg, marginBottom: space.xl },
  title: { margin: 0, fontSize: font.xl, fontWeight: 800, letterSpacing: "-0.02em" },
  description: { marginTop: space.sm, marginBottom: 0, fontSize: font.md, color: color.textMuted, maxWidth: "520px", lineHeight: 1.5 },
  favicon: { borderRadius: "8px", flexShrink: 0, backgroundColor: "#fff" },
  faviconFallback: { display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", backgroundColor: color.surfaceHi, color: color.textMuted, flexShrink: 0 },
  empty: { display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: space.xs, paddingBlock: space.xl },
  emptyArt: { width: "min(420px, 80vw)", height: "auto", borderRadius: radius.lg },
  emptyTitle: { fontSize: font.lg, fontWeight: 700 },
  emptyText: { fontSize: font.md, color: color.textMuted, maxWidth: "320px", lineHeight: 1.5 },
});
