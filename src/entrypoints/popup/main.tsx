import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import { nameForHost } from "../../lib/catalog.ts";
import { loadSiteRules } from "../../lib/config.ts";
import { matchSite, parseHost, type Host } from "../../lib/host.ts";
import type { ToBackground } from "../../lib/messages.ts";
import { formatDuration, timeSavedSeconds } from "../../lib/stats.ts";
import { read, slots, statsSlot, update } from "../../lib/storage.ts";
import { Button } from "../../ui/kit.tsx";
import { Mascot } from "../../ui/Mascot.tsx";
import { color, font, space } from "../../ui/tokens.stylex.ts";

type Current = { readonly kind: "none" } | { readonly kind: "addable"; readonly host: Host } | { readonly kind: "configured"; readonly name: string };

function Popup(): React.JSX.Element {
  const [saved, setSaved] = useState(0);
  const [current, setCurrent] = useState<Current>({ kind: "none" });

  const refresh = async (): Promise<void> => {
    const rules = await loadSiteRules();
    const stats = await Promise.all(rules.map((r) => read(statsSlot(r.host))));
    setSaved(stats.reduce((sum, s) => sum + timeSavedSeconds(s), 0));
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    const url = tab?.url ?? "";
    const match = matchSite({ pageUrl: url, rules });
    if (match) {
      setCurrent({ kind: "configured", name: match.name });
      return;
    }
    const host = parseHost(new URL(url.length > 0 ? url : "about:blank").hostname);
    setCurrent(host ? { kind: "addable", host } : { kind: "none" });
  };

  useEffect(() => {
    refresh().catch(() => undefined);
  }, []);

  const openDashboard = (): void => {
    const message: ToBackground = { kind: "openDashboard" };
    browser.runtime.sendMessage(message).catch(() => undefined);
    window.close();
  };

  const add = async (host: Host): Promise<void> => {
    await update(slots.sites, (sites) => (sites.some((s) => s.host === host) ? sites : [...sites, { host, name: nameForHost(host), addedAt: Date.now() }]));
    await refresh();
  };

  return (
    <div {...stylex.props(s.root)}>
      <div {...stylex.props(s.head)}>
        <Mascot size={64} mood="heureux" />
        <div>
          <div {...stylex.props(s.title)}>Second Thought</div>
          <div {...stylex.props(s.sub)}>{saved > 0 ? `You have saved ${formatDuration(saved)} in total.` : "Every pause counts."}</div>
        </div>
      </div>
      {current.kind === "addable" ? (
        <Button kind="primary" full onClick={() => void add(current.host)}>
          Add {nameForHost(current.host)} to Second Thought
        </Button>
      ) : null}
      {current.kind === "configured" ? <div {...stylex.props(s.note)}>{current.name} is interrupted by Second Thought.</div> : null}
      <Button kind="secondary" full onClick={openDashboard}>
        Open dashboard
      </Button>
    </div>
  );
}

const s = stylex.create({
  root: { width: "320px", padding: space.lg, display: "flex", flexDirection: "column", gap: space.sm, fontFamily: font.family, color: color.text, backgroundColor: color.bg, boxSizing: "border-box" },
  head: { display: "flex", alignItems: "center", gap: space.sm, marginBottom: space.xs },
  title: { fontSize: font.lg, fontWeight: 700 },
  sub: { fontSize: font.sm, color: color.textMuted },
  note: { fontSize: font.sm, color: color.textMuted, textAlign: "center", paddingBlock: space.xs },
});

const el = document.getElementById("root");
if (el) createRoot(el).render(<Popup />);
