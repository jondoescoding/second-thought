<p align="center">
  <a href="https://www.promptbank.club"><img src="docs/banner/banner-calm.png" alt="Second Thought: a mindful pause before distracting websites. Sponsored by Prompt Bank." width="100%"></a>
</p>

<p align="center">
  <b>Second Thought</b> puts one calm breath between you and the websites that eat your day.<br>
  Free and open source. Every feature included. Nothing leaves your browser.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#what-it-does">What it does</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#build-your-own">Build your own</a> ·
  <a href="https://nightshadeai.vercel.app/second-thought-privacy">Privacy</a>
</p>

---

## Sponsored by Prompt Bank

<a href="https://www.promptbank.club"><img src="docs/brand/prompt-bank-mark-yellow.png" alt="Prompt Bank" width="56" align="left"></a>

**[Prompt Bank](https://www.promptbank.club)** is a creator workspace for prompts you actually reuse: find one, shape it, test it, save it, use it again. The prompt that recreates Second Thought from scratch lives there too (see [Build your own](#build-your-own)).

<br clear="left">

---

## Why

You reach for the feed without deciding to. Blockers that slam a wall get uninstalled in a week. Second Thought adds **friction, not a wall**: a short pause that breaks the muscle memory, then lets you choose. Most of the time you close the tab. When you really meant it, you go in on purpose, for as long as you said.

## What it does

<table>
<tr>
<td width="50%"><img src="docs/screenshots/intervention.png" alt="Breathing intervention"></td>
<td width="50%"><img src="docs/screenshots/time-picker.png" alt="Time picker"></td>
</tr>
<tr>
<td><b>Intervention.</b> Open a target site and a full-page pause appears first: breathe in, breathe out, see how often you tried in the last 24 hours. Then pick <i>I don’t want to open it</i> (closes the tab, counts as time saved) or <i>Continue</i>.</td>
<td><b>Re-intervention.</b> Choose how long you need. When the time is up you get asked again, so a quick check never turns into an hour of scrolling.</td>
</tr>
<tr>
<td><img src="docs/screenshots/blocked.png" alt="Blocked screen"></td>
<td><img src="docs/screenshots/overview.png" alt="Dashboard overview"></td>
</tr>
<tr>
<td><b>Blocks.</b> Block sites now or on a schedule. Leave early only through another intervention, or turn on strict mode and there is no way out until the block ends.</td>
<td><b>Dashboard.</b> Every site with the time you saved, per-site stats and a weekly chart.</td>
</tr>
</table>

### Full feature list

| Area | Features |
| --- | --- |
| **Interventions** | Basic Breath (custom phrase, stats), Minimal Breathing, Type Random Text (length 5–20, four character sets, one try then a new text). Pick several and one is chosen at random each time. Duration from 3 seconds to 2 minutes, globally or per site. |
| **When it triggers** | *Immediately* on open · *Delayed*: 1–15 free minutes per clock hour, then an intervention · *Always ask*: choose your time first. |
| **Re-intervention** | On any number of sites. Maximum interval 5–45 minutes, optional “No limit”. A reminder asks “Do you still need it?” when time runs out. |
| **Intentional switching** | Leave a site and come back within 1–10 minutes without a new pause, or require a new pause every time. Optionally close tabs left sitting on an unanswered pause. |
| **Blocks** | One-off (“Start now”, fixed time or no limit) or recurring (days of the week, time range, overnight and all-day). Strict mode. Leave early or pause a block only after an intervention. Relaxing or removing an active block also costs an intervention. |
| **Per site** | Turn the pause off but keep blocking, extra domains, excluded subdomains, excluded paths, rename, remove. |
| **Stats** | Time saved (3 minutes per prevented open), prevented opens, attempts in the last 24 hours, weekly attempts chart, trend since your first week, yearly projection. |
| **Popup** | Add the site you are on in one click, see total time saved. |
| **Privacy** | No account, no analytics, no servers, no remote code. Settings sync through your own browser profile; stats stay on the device. [Privacy policy](https://nightshadeai.vercel.app/second-thought-privacy). |

<details>
<summary>More screenshots</summary>

| | |
| --- | --- |
| ![Reminder](docs/screenshots/reminder.png) | ![Type random text](docs/screenshots/type-random-text.png) |
| ![Always ask](docs/screenshots/always-ask.png) | ![Strict block](docs/screenshots/blocked-strict.png) |
| ![Site detail](docs/screenshots/site-detail.png) | ![Blocks](docs/screenshots/blocks.png) |
| ![Customize](docs/screenshots/customize.png) | ![Re-intervention settings](docs/screenshots/re-intervention.png) |

</details>

## Install

**From the stores:** [Chrome Web Store](https://chromewebstore.google.com/detail/gaonejephoefngjnelmmnlohhnlbbihp) (in review, the link works once it is approved) · Microsoft Edge Add-ons (coming soon). Until then, use the [latest release](https://github.com/jondoescoding/second-thought/releases/latest) zip.

**From source:**

```bash
bun install
bun run build          # → .output/chrome-mv3
```

Then open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, click **Load unpacked** and pick `.output/chrome-mv3`.

## How it works

```mermaid
flowchart LR
  P[Page loads] --> C[Content script asks: target?]
  C --> B[Background worker]
  B --> E{Pure engine decides}
  E -- blocked --> X[Blocked screen]
  E -- allowed --> G[Page shows]
  E -- intervene --> I[Breathing / typing pause]
  E -- always ask --> T[Time picker]
  I --> D{Your choice}
  D -- close --> S[Tab closes · time saved]
  D -- continue --> A[Allowance + optional reminder alarm]
  A -. time up .-> R[“Do you still need it?”]
```

- **Manifest V3**, permissions: `storage`, `tabs`, `alarms`, `favicon`, all sites (to show the pause on the sites you pick).
- The pause renders in a **closed shadow root** on the page, so sites cannot restyle or remove it.
- All decisions come from a **pure, unit-tested engine** (`src/lib/engine.ts`) with three explicit state machines. See [`docs/STATES.md`](docs/STATES.md).
- Timers use `chrome.alarms`, so reminders survive the service worker going to sleep.

**Stack:** [WXT](https://wxt.dev) · React 19 · [StyleX](https://stylexjs.com) · zod · TypeScript (strict) · Bun · Playwright for end-to-end tests.

```bash
bun run check   # tsc --noEmit
bun run test    # engine, host matching, blocks
bun run e2e     # loads the extension in Chromium and drives every flow; screenshots in .verify/
```

## Based on

| What | Credit |
| --- | --- |
| **The idea and the behaviour** | Inspired by [one sec](https://one-sec.app) by riedel.wtf, whose research ([PNAS 2023](https://www.pnas.org/doi/10.1073/pnas.2213114120)) shows a short pause cuts app opens by 57%. Second Thought is an independent, open-source project and is not affiliated with or endorsed by one sec. Behaviour and option values were studied with [REA](https://github.com/morluto/rea); no code, text or artwork was copied. See [`docs/SPEC.md`](docs/SPEC.md). |
| **Mascot** | Runs on the [bloub](https://github.com/jeremy-prt/bloub) SVG engine by jeremy-prt (MIT, vendored in `src/vendor/bloub`) with our own shape, colour and expressions. |
| **Design and motion** | Built with Emil Kowalski’s [design-engineering skills](https://github.com/emilkowalski/skills) (easing, timing, press feedback). |
| **Artwork** | Generated with Google Nano Banana 2 through [Kie AI](https://kie.ai) (`scripts/gen-assets.ts`, `scripts/gen-banner.ts`). |
| **Maker** | [NightShade AI](https://nightshadeai.vercel.app) · [@jondoescoding](https://github.com/jondoescoding) |

## Build your own

Want something like this for your own habit, site or app? The full build prompt is on **[Prompt Bank](https://www.promptbank.club)**: copy it into your coding agent and adapt it.

## Banner options

Three banner variants were generated for this README. `calm` is in use; swap the image path at the top to try another.

| calm | split | product |
| --- | --- | --- |
| ![calm](docs/banner/banner-calm.png) | ![split](docs/banner/banner-split.png) | ![product](docs/banner/banner-product.png) |

## License

MIT. See [LICENSE](LICENSE). The bloub engine keeps its own MIT license in `src/vendor/bloub/LICENSE`.
