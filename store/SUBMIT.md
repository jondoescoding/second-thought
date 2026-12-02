# Submitting Second Thought to the stores

Everything to upload is in this folder and in `.output/second-thought-1.0.0-chrome.zip` (rebuild with `bun run zip`). Copy text from `listing.md`.

## Status

| Store | Item | Status |
| --- | --- | --- |
| Chrome Web Store | `gaonejephoefngjnelmmnlohhnlbbihp`, publisher nightshadeai (53925371+jondoescoding@users.noreply.github.com) | Submitted 2026-12-02, pending review, auto-publish on approval |
| Edge Add-ons | not created yet | Needs a personal Microsoft account enrolled in the Edge program |

## How the agent drives the Chrome dashboard

Chromium blocks every extension, including OpenCode browse, from Web Store pages. The dashboard can still be driven from outside the browser with **agent-desktop** (Windows UI Automation). It worked end to end for the first submission:

- `agent-desktop list-windows --app msedge` → window id; `find --window-id <id> --role <role> --name <label>` → ref.
- Text fields: `set-value '<ref>' '<text>'` (delivered_verified). Checkboxes: `check`.
- Dropdowns: `click` the combobox, `find --role option --name <value>`, then `click` the option (`select` does not work on these).
- Uploads: `click` the “Drop image here” / “Select file” button. A Windows **Open** dialog appears as its own msedge window. `set-value` its “File name:” textfield, then `click` the **Open** button that sits directly under the dialog window (the other two “Open” matches are combobox arrows).
- Quote refs in PowerShell (`'@s…:e1'`).

Both stores need the account owner to register and accept the developer terms once.

## Chrome Web Store (about 10 minutes, $5 once)

1. Open https://chrome.google.com/webstore/devconsole and sign in with the Google account that should own the listing.
2. First time only: pay the $5 registration fee. Under **Account**, set publisher name **NightShade AI**, contact email `jondoescoding@proton.me`, and verify the email.
3. **New item** → upload `second-thought-1.0.0-chrome.zip`.
4. **Store listing**
   - Description: “Description” section of `listing.md`
   - Category: Workflow & Planning · Language: English
   - Store icon: `icon-128x128.png`
   - Screenshots: `screenshot-1` … `screenshot-5` (1280×800)
   - Small promo tile: `promo-small-440x280.png` · Marquee: `promo-marquee-1400x560.png`
   - Homepage: https://github.com/jondoescoding/second-thought · Support: …/issues
5. **Privacy**
   - Single purpose and each permission justification: copy from `listing.md`
   - Remote code: **No**
   - Data usage: tick nothing collected, then tick all three certifications
   - Privacy policy URL: https://nightshadeai.vercel.app/second-thought-privacy
6. **Distribution**: Public, all regions, free.
7. **Submit for review.** Review usually takes a few days. Broad host permissions can add time.

## Microsoft Edge Add-ons (free)

Use a **personal** Microsoft account, not the MC Systems work account. Your Edge profile signs Partner Center into the MC Systems tenant, which has no Edge program.

1. Open https://partner.microsoft.com/dashboard/microsoftedge/public/login?ref=dd in an InPrivate window, or after switching account. Sign in with your personal Microsoft account.
2. Enrol in the **Microsoft Edge program**: account type Individual (or Company “NightShade AI”), publisher display name **NightShade AI**, contact `jondoescoding@proton.me`.
3. **Create new extension** → upload the same zip.
4. **Availability**: Public, all markets.
5. **Properties**: category Productivity · privacy policy URL as above · website and support URLs as above · mature content: no.
6. **Store listings** (English): description and short description from `listing.md`, logo `logo-300x300.png`, small tile `promo-small-440x280.png`, large tile `promo-marquee-1400x560.png`, screenshots 1–5.
7. **Submission options** → notes for certification: “No account needed. Add any site on the dashboard (Overview → Enter website to add), then open it to see the pause.” → **Publish.**

Once both accounts exist, the agent can fill and update the Edge listing through browse. Chrome stays manual because its pages block extensions.
