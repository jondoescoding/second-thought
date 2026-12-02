# Behaviour spec

What Second Thought does, and the reference behaviour it matches. The reference was read from the official one sec browser extension 1.4.2 (MV3), installed in Edge, with REA (`rea-agents analyze-javascript-application`) and a prettified read of its bundle. Only behaviour, timings and option values were taken. No code, text blocks, images or brand assets were copied.

## Architecture of the reference (and of ours)

| Part | Reference | Second Thought |
| --- | --- | --- |
| Permissions | storage, tabs, alarms, `<all_urls>` | same + `favicon` (local favicon cache instead of a network favicon service) |
| Intervention UI | Content script at `document_start`, React in a closed shadow root | Same (WXT `createShadowRootUi`) |
| Blocking | No declarativeNetRequest: the overlay covers the page | Same |
| Timers | `chrome.alarms` "reminder" per host | Same (`reminder:<host>`), plus a 1-minute `tick` for block start/end |
| Storage | All in `storage.local` | Settings in `storage.sync` (follow the Edge profile), runtime + stats in `storage.local` |
| Pro gating | `featureAvailability` table: unlimited re-intervention, alternate intervention types, recurring blocks, domain scope, unlimited odd timings are Pro | None. Everything is on. |

## Option values (match the reference)

| Setting | Values |
| --- | --- |
| Breath duration | Quick 3 s, Medium 6 s (default), Regular 10 s, Long 20 s, Pro 40 s, Extreme 80 s, Ultra 2 min |
| Random text length | Short 5, Medium 8 (default), Regular 12, Long 20 |
| Random text charset | lowercase, mixed case, alphanumeric, alphanumeric + special |
| Intentional website switching | Allow to open once (default), allow leaving for 1 / 3 / 5 / 10 min |
| Re-intervention max interval | 5, 10, 15 (default), 30, 45 min, No limit |
| Delayed mode | 1–15 min of free use per clock hour (default 5); resets at the next full hour |
| Time saved | 3 minutes per prevented open |

## Flows

1. **Visit a target.** The content script sends `check`. The background decides (see `STATES.md`) and replies with a screen.
2. **Immediate.** Exercise runs (breath or typing). Then "I don’t want to open X" (closes the tab, counts as prevented) or "Continue to X" (grants the allowance).
3. **Re-intervention.** After the exercise, the time picker asks "How much time do you need on X?". A reminder alarm fires at that time: "Do you still need X?" → Close, or Intervention.
4. **Delayed.** First visit in an hour starts a free window. When it is used up, a reminder fires; the next visit intervenes.
5. **Always ask.** The time picker comes first, no exercise; the reminder fires at the chosen time.
6. **Intentional switching.** Leaving a granted site (another tab, another window, or the browser losing focus) revokes the allowance, or starts an away window when a timeout is set.
7. **Close tab on intervention exit.** Tabs left sitting on an unanswered intervention close when you switch away.
8. **Blocks.** Once (Start now, fixed or no limit) or Recurring (days + time range, overnight and all-day supported). Strict = no way out while active (never allowed with no limit). Non-strict blocks can be left early after an intervention, for a picked time, or quit.
9. **Relax / remove an active block** from the dashboard costs an intervention.
10. **Domain scope.** Extra domains, excluded subdomains, excluded paths per site.

## Not ported (needs the phone app or an account)

Sign-in, account sync with the phone apps, the paywall, review prompts, onboarding questionnaire, and the "Need help?" chat widget.
