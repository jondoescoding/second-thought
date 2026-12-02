import { z } from "zod";

/** A registrable site key such as "x.com" or "reddit.com/r/all". Lower case, no "www.". */
export const HostSchema = z.string().min(1).brand<"Host">();
export type Host = z.infer<typeof HostSchema>;

const WWW = /^www\d*\./;

/** Turns what a person types ("https://www.Reddit.com/", "x.com") into a Host, or null. */
export function parseHost(input: string): Host | null {
  const trimmed = input.trim().toLowerCase();
  if (trimmed.length === 0) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const hostname = url.hostname.replace(WWW, "");
  if (!hostname.includes(".") && hostname !== "localhost") return null;
  const path = url.pathname.split("/").filter(Boolean).join("/");
  const parsed = HostSchema.safeParse(path.length > 0 ? `${hostname}/${path}` : hostname);
  return parsed.success ? parsed.data : null;
}

/** Hostname of a page URL without "www.", or null for non-web pages. */
export function pageHostname(pageUrl: string): string | null {
  try {
    const url = new URL(pageUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.hostname.toLowerCase().replace(WWW, "");
  } catch {
    return null;
  }
}

export function pathSegments(pageUrl: string): readonly string[] {
  try {
    return new URL(pageUrl).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
}

export type MatchRule = {
  readonly host: Host;
  readonly associatedDomains: readonly string[];
  readonly excludedSubdomains: readonly string[];
  readonly excludedPaths: readonly string[];
};

function keyParts(key: string): { readonly domain: string; readonly path: readonly string[] } {
  const [domain = "", ...path] = key.split("/").filter(Boolean);
  return { domain, path };
}

function startsWith(segments: readonly string[], prefix: readonly string[]): boolean {
  return prefix.length <= segments.length && prefix.every((part, i) => segments[i] === part);
}

function domainCovers({ domain, hostname }: { domain: string; hostname: string }): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Finds the configured site a page URL belongs to.
 * A site matches its own domain and every subdomain, plus any associated domains,
 * minus excluded subdomains ("m" excludes m.reddit.com) and excluded paths.
 */
export function matchSite<T extends MatchRule>({ pageUrl, rules }: { pageUrl: string; rules: readonly T[] }): T | null {
  const hostname = pageHostname(pageUrl);
  if (hostname === null) return null;
  const segments = pathSegments(pageUrl);
  for (const rule of rules) {
    const keys = [rule.host, ...rule.associatedDomains];
    for (const key of keys) {
      const { domain, path } = keyParts(key);
      if (!domainCovers({ domain, hostname })) continue;
      if (!startsWith(segments, path)) continue;
      const subdomain = hostname === domain ? "" : hostname.slice(0, -domain.length - 1);
      if (subdomain.length > 0 && rule.excludedSubdomains.includes(subdomain)) continue;
      const rest = segments.slice(path.length);
      const excluded = rule.excludedPaths.some((excludedPath) => startsWith(rest, excludedPath.split("/").filter(Boolean)));
      if (excluded) continue;
      return rule;
    }
  }
  return null;
}
