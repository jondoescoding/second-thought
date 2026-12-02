/** Popular distracting sites offered as suggestions in the "Enter website to add…" search. */
export type CatalogEntry = { readonly host: string; readonly name: string; readonly keywords: readonly string[] };

export const CATALOG: readonly CatalogEntry[] = [
  { host: "facebook.com", name: "Facebook", keywords: ["social", "friends", "feed"] },
  { host: "x.com", name: "X", keywords: ["twitter", "social", "posts"] },
  { host: "instagram.com", name: "Instagram", keywords: ["social", "photos", "reels"] },
  { host: "youtube.com", name: "YouTube", keywords: ["video", "shorts", "channels"] },
  { host: "reddit.com", name: "Reddit", keywords: ["forums", "community", "discussion"] },
  { host: "tiktok.com", name: "TikTok", keywords: ["short video", "trends"] },
  { host: "threads.net", name: "Threads", keywords: ["social", "posts"] },
  { host: "bsky.app", name: "Bluesky", keywords: ["social", "posts"] },
  { host: "linkedin.com", name: "LinkedIn", keywords: ["jobs", "networking", "feed"] },
  { host: "pinterest.com", name: "Pinterest", keywords: ["ideas", "images"] },
  { host: "snapchat.com", name: "Snapchat", keywords: ["stories", "messaging"] },
  { host: "tumblr.com", name: "Tumblr", keywords: ["blogs"] },
  { host: "twitch.tv", name: "Twitch", keywords: ["streaming", "gaming"] },
  { host: "netflix.com", name: "Netflix", keywords: ["streaming", "shows", "movies"] },
  { host: "primevideo.com", name: "Prime Video", keywords: ["streaming", "shows"] },
  { host: "disneyplus.com", name: "Disney+", keywords: ["streaming"] },
  { host: "hulu.com", name: "Hulu", keywords: ["streaming"] },
  { host: "amazon.com", name: "Amazon", keywords: ["shopping"] },
  { host: "ebay.com", name: "eBay", keywords: ["shopping", "auctions"] },
  { host: "news.ycombinator.com", name: "Hacker News", keywords: ["news", "tech"] },
  { host: "cnn.com", name: "CNN", keywords: ["news"] },
  { host: "bbc.co.uk", name: "BBC", keywords: ["news"] },
  { host: "nytimes.com", name: "The New York Times", keywords: ["news"] },
  { host: "9gag.com", name: "9GAG", keywords: ["memes", "funny"] },
  { host: "discord.com", name: "Discord", keywords: ["chat", "community"] },
  { host: "spotify.com", name: "Spotify", keywords: ["music"] },
];

export function nameForHost(host: string): string {
  const known = CATALOG.find((c) => c.host === host);
  if (known) return known.name;
  const base = host.split("/")[0]?.split(".").slice(-2, -1)[0] ?? host;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function searchCatalog(query: string): readonly CatalogEntry[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return CATALOG;
  return CATALOG.filter((c) => c.host.includes(q) || c.name.toLowerCase().includes(q) || c.keywords.some((k) => k.includes(q)));
}

/**
 * The browser's own favicon cache (needs the "favicon" permission). Nothing leaves the machine;
 * a site the browser has never visited shows the default globe.
 */
export function faviconUrl({ host, extensionBase }: { host: string; extensionBase: string }): string {
  const domain = host.split("/")[0] ?? host;
  return `${extensionBase}_favicon/?pageUrl=${encodeURIComponent(`https://${domain}`)}&size=64`;
}
