# Second Thought — agent notes

Personal MV3 extension for Edge. WXT + React 19 + StyleX + zod. TypeScript only.

## Layout

| Path | Holds |
| --- | --- |
| `src/lib/engine.ts` | Pure core: allowance machine, delay window, `decideVisit`. No browser APIs. |
| `src/lib/blocks.ts` | Which blocks are active at a time (recurring, overnight, once, pauses). |
| `src/lib/host.ts` | `Host` brand, `parseHost`, `matchSite` (subdomains, associated domains, exclusions). |
| `src/lib/schemas.ts` | Every stored shape as a zod schema, plus option value tables. |
| `src/lib/storage.ts` | Typed slots. Settings → `storage.sync`, runtime/stats → `storage.local`. |
| `src/lib/messages.ts` | Background ↔ overlay messages (zod discriminated unions). |
| `src/entrypoints/background.ts` | Driver: reads state, asks the engine, runs effects, logs transitions. |
| `src/entrypoints/content/` | Mounts the overlay in a shadow root at `document_start`. |
| `src/overlay/` | Overlay screen machine (`machine.ts`), screens, exercises. |
| `src/dashboard/` | Options page: Overview, site detail, Block, Customize. |
| `src/ui/` | Tokens (`defineConsts`), kit, icons, mascot, time picker. |
| `src/vendor/bloub/` | Vendored MIT engine for the mascot. Do not edit its numbers; see its LICENSE. |

## Rules

- Keep `engine.ts`, `blocks.ts`, `host.ts` pure and covered by `bun test`. Add a test with every behaviour change.
- New state or screen: update the union, the `transition` switch, and `docs/STATES.md` in the same change.
- Tokens are `stylex.defineConsts`, not `defineVars`: the overlay lives in a shadow root where `:root` variables do not reach.
- Every extension page must import `src/ui/kit.tsx` (it imports `shared.css`). StyleX appends its CSS to that shared chunk; a page that skips it renders unstyled. See `cssInjectionTarget` in `wxt.config.ts`.
- The overlay shadow root is `closed` in production and `open` only in `--mode e2e` so tests can click it.
- Behaviour values come from `docs/SPEC.md`. Change the spec with the code.
- Art comes from `scripts/gen-assets.ts` and README banners from `scripts/gen-banner.ts` (Kie, Nano Banana 2, client in `scripts/lib/kie.ts`). The key is never bundled. It lives in Infisical project `jondoescoding` (env dev, path /) as `KIE_CODEX`: `infisical run --projectId b65d568f-f672-4cc7-b748-573f06719d69 --env dev --path / -- bun scripts/gen-banner.ts`.
- Product name is **Second Thought** (renamed from only-one-sec to avoid the one sec trademark). Store listing title: "Second Thought: Mindful Pause for Websites". Publisher: NightShade AI. Privacy policy: https://nightshadeai.vercel.app/second-thought-privacy (source in the `nightshade-ai` repo, `frontend/src/about/policies.tsx`).
- Store assets (screenshots 1280×800, promo tiles) are built by `scripts/store-assets.ts` into `store/`.

## Verify

`bun run check`, `bun run test`, then `bun run e2e` (Node runs the e2e script: Playwright's pipe does not work under Bun on Windows). Look at `.verify/*.png` before calling UI work done.
