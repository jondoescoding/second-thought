/** Dashboard shell: header with the three tabs, hash routing, page container. */
import * as stylex from "@stylexjs/stylex";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { parseHost, type Host } from "../lib/host.ts";
import { IconHand, IconOverview, IconSliders } from "../ui/icons.tsx";
import { color, font, motion, radius, space } from "../ui/tokens.stylex.ts";
import { BlockPage } from "./BlockPage.tsx";
import { CustomizePage } from "./CustomizePage.tsx";
import { OverviewPage } from "./OverviewPage.tsx";
import { SitePage } from "./SitePage.tsx";

export type Route = { readonly kind: "overview" } | { readonly kind: "site"; readonly host: Host } | { readonly kind: "block" } | { readonly kind: "customize" };

function parseRoute(hash: string): Route {
  const [, page, rest] = hash.replace(/^#/, "").split("/");
  switch (page) {
    case "block":
      return { kind: "block" };
    case "customize":
      return { kind: "customize" };
    case "site": {
      const host = parseHost(decodeURIComponent(rest ?? ""));
      return host ? { kind: "site", host } : { kind: "overview" };
    }
    default:
      return { kind: "overview" };
  }
}

export function routeHref(route: Route): string {
  switch (route.kind) {
    case "overview":
      return "#/overview";
    case "block":
      return "#/block";
    case "customize":
      return "#/customize";
    case "site":
      return `#/site/${encodeURIComponent(route.host)}`;
    default: {
      const _exhaustive: never = route;
      return _exhaustive;
    }
  }
}

export function navigate(route: Route): void {
  location.hash = routeHref(route);
}

const TABS = [
  { kind: "overview", label: "Overview", icon: <IconOverview /> },
  { kind: "block", label: "Block", icon: <IconHand /> },
  { kind: "customize", label: "Customize", icon: <IconSliders /> },
] as const;

export function Dashboard(): React.JSX.Element {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.hash));
  useEffect(() => {
    const onHash = (): void => {
      setRoute(parseRoute(location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const activeTab = route.kind === "site" ? "overview" : route.kind;

  return (
    <div {...stylex.props(s.app)}>
      <header {...stylex.props(s.header)}>
        <a href="#/overview" {...stylex.props(s.brand)}>
          <img src={browser.runtime.getURL("/art/logo.png")} alt="" width={30} height={30} {...stylex.props(s.logo)} />
          Second Thought
        </a>
        <nav {...stylex.props(s.nav)} aria-label="Sections">
          {TABS.map((tab) => (
            <a key={tab.kind} href={routeHref({ kind: tab.kind })} aria-current={activeTab === tab.kind ? "page" : undefined} {...stylex.props(s.tab, activeTab === tab.kind && s.tabActive)}>
              {tab.icon}
              {tab.label}
            </a>
          ))}
        </nav>
        <div {...stylex.props(s.headerEnd)} />
      </header>
      <main {...stylex.props(s.main)}>
        <Page route={route} />
      </main>
    </div>
  );
}

function Page({ route }: { route: Route }): React.JSX.Element {
  switch (route.kind) {
    case "overview":
      return <OverviewPage />;
    case "site":
      return <SitePage host={route.host} />;
    case "block":
      return <BlockPage />;
    case "customize":
      return <CustomizePage />;
    default: {
      const _exhaustive: never = route;
      return _exhaustive;
    }
  }
}

const s = stylex.create({
  app: { minHeight: "100vh", backgroundColor: color.bg, color: color.text, fontFamily: font.family, WebkitFontSmoothing: "antialiased" },
  header: {
    position: "sticky",
    top: 0,
    zIndex: 10,
    display: "grid",
    gridTemplateColumns: "1fr auto 1fr",
    alignItems: "center",
    gap: space.md,
    paddingBlock: space.md,
    paddingInline: space.xl,
    backgroundColor: "rgba(28,28,30,0.86)",
    backdropFilter: "blur(16px)",
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: color.line,
  },
  brand: { display: "inline-flex", alignItems: "center", gap: space.sm, fontSize: font.lg, fontWeight: 800, letterSpacing: "-0.02em", color: color.text, textDecoration: "none" },
  logo: { borderRadius: "8px" },
  nav: { display: "flex", gap: space.xxs },
  tab: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.xs,
    paddingBlock: "10px",
    paddingInline: space.md,
    borderRadius: radius.pill,
    color: { default: color.text, ":hover": color.text },
    backgroundColor: { default: "transparent", ":hover": color.surface },
    textDecoration: "none",
    fontSize: font.md,
    fontWeight: 600,
    transitionProperty: "background-color",
    transitionDuration: motion.fast,
    transitionTimingFunction: "ease",
  },
  tabActive: { backgroundColor: { default: color.surfaceHi, ":hover": color.surfaceHi } },
  headerEnd: {},
  main: { maxWidth: "1040px", marginInline: "auto", paddingInline: space.xl, paddingBlock: space.xl, boxSizing: "border-box" },
});
