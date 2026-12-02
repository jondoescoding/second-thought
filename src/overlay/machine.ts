/**
 * The overlay's screen machine. Pure: `transition` maps (state, event) → state.
 * Side effects (messages to the background, closing the tab) run in Overlay.tsx from `effectFor`.
 */
import type { ToPage } from "../lib/messages.ts";

type Intervention = Extract<ToPage, { kind: "showIntervention" }>;
type AskDuration = Extract<ToPage, { kind: "askDuration" }>;
type Blocked = Extract<ToPage, { kind: "showBlocked" }>;
type SiteRef = Intervention["site"];

export type OverlayState =
  | { readonly kind: "hidden" }
  | { readonly kind: "intervention"; readonly msg: Intervention; readonly done: boolean }
  | { readonly kind: "durationPrompt"; readonly site: SiteRef; readonly attemptTs: number; readonly maxMinutes: number; readonly allowNoLimit: boolean; readonly initial: boolean }
  | { readonly kind: "reminder"; readonly site: SiteRef }
  | { readonly kind: "blocked"; readonly msg: Blocked }
  | { readonly kind: "leaveBlockIntervention"; readonly msg: Blocked; readonly done: boolean }
  | { readonly kind: "leaveBlockPrompt"; readonly msg: Blocked }
  | { readonly kind: "blocksCleared"; readonly site: SiteRef }
  | { readonly kind: "closing" };

export type OverlayEvent =
  | { readonly kind: "received"; readonly msg: ToPage }
  | { readonly kind: "exerciseDone" }
  | { readonly kind: "continue" }
  | { readonly kind: "prevent" }
  | { readonly kind: "minutesPicked"; readonly minutes: number | null }
  | { readonly kind: "reminderIntervention" }
  | { readonly kind: "leaveBlock" }
  | { readonly kind: "keepBlock" };

export const INITIAL: OverlayState = { kind: "hidden" };

function fromAskDuration(msg: AskDuration): OverlayState {
  return { kind: "durationPrompt", site: msg.site, attemptTs: msg.attemptTs, maxMinutes: msg.maxMinutes, allowNoLimit: msg.allowNoLimit, initial: true };
}

function onReceived({ state, msg }: { state: OverlayState; msg: ToPage }): OverlayState {
  switch (msg.kind) {
    case "showIntervention":
      return { kind: "intervention", msg, done: false };
    case "askDuration":
      return fromAskDuration(msg);
    case "showReminder":
      return { kind: "reminder", site: msg.site };
    case "showBlocked":
      // Already on the blocked flow for the same blocks: keep the person where they are.
      if ((state.kind === "leaveBlockIntervention" || state.kind === "leaveBlockPrompt") && sameBlocks(state.msg, msg)) return state;
      return { kind: "blocked", msg };
    case "allowed":
      return state.kind === "closing" ? state : { kind: "hidden" };
    case "blocksCleared":
      return state.kind === "blocked" || state.kind === "leaveBlockIntervention" || state.kind === "leaveBlockPrompt" ? { kind: "blocksCleared", site: state.msg.site } : state;
    default: {
      const _exhaustive: never = msg;
      return _exhaustive;
    }
  }
}

function sameBlocks(a: Blocked, b: Blocked): boolean {
  return a.blocks.map((x) => x.blockId).join() === b.blocks.map((x) => x.blockId).join();
}

export function transition({ state, event }: { state: OverlayState; event: OverlayEvent }): OverlayState {
  if (event.kind === "received") return onReceived({ state, msg: event.msg });
  switch (state.kind) {
    case "hidden":
    case "closing":
    case "blocksCleared":
      return state;
    case "intervention":
      switch (event.kind) {
        case "exerciseDone":
          return { ...state, done: true };
        case "continue":
          return state.msg.prompt === "none"
            ? { kind: "hidden" }
            : {
                kind: "durationPrompt",
                site: state.msg.site,
                attemptTs: state.msg.attemptTs,
                maxMinutes: state.msg.maxMinutes,
                allowNoLimit: state.msg.allowNoLimit,
                initial: false,
              };
        case "prevent":
          return { kind: "closing" };
        default:
          return state;
      }
    case "durationPrompt":
      switch (event.kind) {
        case "minutesPicked":
          return { kind: "hidden" };
        case "prevent":
          return { kind: "closing" };
        default:
          return state;
      }
    case "reminder":
      switch (event.kind) {
        case "reminderIntervention":
          return { kind: "hidden" };
        case "prevent":
          return { kind: "closing" };
        default:
          return state;
      }
    case "blocked":
      switch (event.kind) {
        case "leaveBlock":
          return { kind: "leaveBlockIntervention", msg: state.msg, done: false };
        case "prevent":
          return { kind: "closing" };
        default:
          return state;
      }
    case "leaveBlockIntervention":
      switch (event.kind) {
        case "exerciseDone":
          return { ...state, done: true };
        case "leaveBlock":
          return { kind: "leaveBlockPrompt", msg: state.msg };
        case "keepBlock":
          return { kind: "blocked", msg: state.msg };
        case "prevent":
          return { kind: "closing" };
        default:
          return state;
      }
    case "leaveBlockPrompt":
      switch (event.kind) {
        case "minutesPicked":
          return { kind: "hidden" };
        case "keepBlock":
          return { kind: "blocked", msg: state.msg };
        default:
          return state;
      }
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
