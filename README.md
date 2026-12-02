# Second Thought

A personal browser extension (Edge / Chrome, MV3) that puts a mindful pause in front of distracting websites. Feature-matched to the one sec browser extension, with every Pro feature on, our own design, art and mascot.

## Install in Edge

```
bun install
bun run build
```

1. Open `edge://extensions`, turn on **Developer mode**.
2. **Load unpacked** → pick `.output/chrome-mv3`.
3. Turn the official one sec extension off, or you get two interventions per visit.
4. Optional: in the extension's details, turn on **Allow in InPrivate**.

## Commands

| Command | Does |
| --- | --- |
| `bun run build` | Production build to `.output/chrome-mv3` |
| `bun run dev` | WXT dev mode with reload |
| `bun run check` | `tsc --noEmit` (strict) |
| `bun run test` | Unit tests for the engine, host matching and blocks |
| `bun run e2e` | Builds the e2e variant and drives every flow in Chromium; screenshots in `.verify/` |
| `bun run assets` | Regenerates the artwork with Nano Banana 2 via Kie (`KIE_API_KEY`); `--reprocess` re-crops without the API |

## Docs

- `docs/SPEC.md` — behaviour and option values, and where they came from
- `docs/STATES.md` — the three state machines with diagrams
- `AGENTS.md` — rules for agents working here

## Credits

The mascot runs on the [bloub](https://github.com/jeremy-prt/bloub) engine by jeremy-prt (MIT, vendored in `src/vendor/bloub`) with our own shape, colour and expressions.
