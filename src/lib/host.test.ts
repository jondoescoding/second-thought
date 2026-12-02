import { describe, expect, test } from "bun:test";
import { matchSite, parseHost, type Host, type MatchRule } from "./host.ts";

function h(input: string): Host {
  const parsed = parseHost(input);
  if (parsed === null) throw new Error(`bad host ${input}`);
  return parsed;
}

function rule(host: string, extra: Partial<Omit<MatchRule, "host">> = {}): MatchRule {
  return { host: h(host), associatedDomains: [], excludedSubdomains: [], excludedPaths: [], ...extra };
}

describe("parseHost", () => {
  test("normalises typed input", () => {
    expect(String(parseHost("https://www.Reddit.com/"))).toBe("reddit.com");
    expect(String(parseHost("x.com"))).toBe("x.com");
    expect(String(parseHost("reddit.com/r/all/"))).toBe("reddit.com/r/all");
  });
  test("rejects junk", () => {
    expect(parseHost("")).toBeNull();
    expect(parseHost("hello")).toBeNull();
    expect(parseHost("chrome://extensions")).toBeNull();
  });
});

describe("matchSite", () => {
  const rules = [rule("x.com"), rule("reddit.com", { excludedSubdomains: ["old"], excludedPaths: ["r/programming"] }), rule("youtube.com", { associatedDomains: ["youtu.be"] })];

  test("matches domain and subdomains", () => {
    expect(matchSite({ pageUrl: "https://x.com/home", rules })?.host).toBe(h("x.com"));
    expect(matchSite({ pageUrl: "https://mobile.x.com/", rules })?.host).toBe(h("x.com"));
    expect(matchSite({ pageUrl: "https://notx.com/", rules })).toBeNull();
  });
  test("honours exclusions", () => {
    expect(matchSite({ pageUrl: "https://old.reddit.com/", rules })).toBeNull();
    expect(matchSite({ pageUrl: "https://www.reddit.com/r/programming/top", rules })).toBeNull();
    expect(matchSite({ pageUrl: "https://www.reddit.com/r/funny", rules })?.host).toBe(h("reddit.com"));
  });
  test("associated domains", () => {
    expect(matchSite({ pageUrl: "https://youtu.be/abc", rules })?.host).toBe(h("youtube.com"));
  });
  test("path-scoped site keys", () => {
    const scoped = [rule("reddit.com/r/all")];
    expect(matchSite({ pageUrl: "https://reddit.com/r/all/new", rules: scoped })?.host).toBe(h("reddit.com/r/all"));
    expect(matchSite({ pageUrl: "https://reddit.com/r/funny", rules: scoped })).toBeNull();
  });
});
