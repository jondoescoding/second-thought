# Store listing copy (Chrome Web Store + Edge Add-ons)

**Name (from manifest):** Second Thought
**Title / display name:** Second Thought: Mindful Pause for Websites
**Category:** Productivity → Workflow & Planning (Chrome) / Productivity (Edge)
**Language:** English
**Publisher:** NightShade AI
**Website:** https://github.com/jondoescoding/second-thought
**Support:** https://github.com/jondoescoding/second-thought/issues · jondoescoding@proton.me
**Privacy policy:** https://nightshadeai.vercel.app/second-thought-privacy

## Summary (≤132 chars)

A mindful pause before distracting websites: breathing interventions, re-interventions, schedules and strict blocks.

## Description

Second Thought puts one calm breath between you and the websites that eat your day.

You reach for the feed without deciding to. Blockers that slam a wall get uninstalled in a week. Second Thought adds friction, not a wall: a short pause that breaks the habit, then lets you choose. Most of the time you close the tab. When you really meant it, you go in on purpose, for as long as you said.

WHAT IT DOES
• Interventions: a breathing pause (3 seconds to 2 minutes), a minimal breathing pause, or a type-the-random-text challenge before any site you pick.
• Re-intervention: choose how long you need; when the time is up, you are asked again.
• Timing: pause immediately, after a few free minutes each hour, or ask for a time first.
• Intentional switching: come back within a few minutes without a new pause, or require one every time.
• Blocks: block sites now or on a weekly schedule. Leave early only through another pause, or use strict mode with no way out.
• Per-site settings: extra domains, excluded subdomains and paths, custom duration.
• Stats: time saved, prevented opens, attempts in the last 24 hours, weekly chart.

FREE AND PRIVATE
Every feature is free. No account, no analytics, no ads, no servers, no remote code. Your settings sync through your own browser profile and your stats stay on your device. Open source on GitHub.

Made by NightShade AI.

## Single purpose

Show a short, mindful pause (or a block screen) before websites the user has chosen, to reduce habitual use of those sites.

## Permission justifications

- **storage**: Saves the user’s list of websites, settings and local usage stats.
- **tabs**: Reads the address of the active tab to check it against the user’s list, closes the tab when the user chooses “I don’t want to open it”, and opens the dashboard.
- **alarms**: Schedules the re-intervention reminder and starts/ends scheduled blocks.
- **favicon**: Shows website icons from the browser’s own icon cache in the dashboard, so no request goes to a third-party icon service.
- **Host permission (<all_urls>)**: The user can add any website. The content script must run on those pages to display the pause or block screen over them. It reads only the page URL; page content is never read or sent anywhere.
- **Remote code**: No. All code is in the package.

## Data usage

Collects none of: personally identifiable info, health, financial, authentication, personal communications, location, web history, user activity, website content.
Certifies: not sold to third parties; not used for unrelated purposes; not used for creditworthiness or lending.
