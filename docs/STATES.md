# State machines

Three explicit machines. Each one is a discriminated union plus one pure `transition` function.

## 1. Allowance (per site) — `src/lib/engine.ts`

Whether a person may pass a target site without a new intervention.

```mermaid
stateDiagram-v2
  [*] --> none
  none --> active: granted (Continue / blocks cleared)
  active --> none: revoked (reminder fired, block started)
  active --> none: leftSite, switch timeout = "Allow to open once"
  active --> away: leftSite, switch timeout = N min
  away --> active: visit before deadline (and deadline still within timeout)
  away --> none: visit after deadline / revoked
  none --> none: leftSite / revoked
```

Sites with a pending reminder (time picked in the picker) are exempt from `leftSite`: their time runs out by the alarm, not by switching tabs.

## 2. Visit decision — `decideVisit` in `src/lib/engine.ts`

Not a machine with memory, but a total function that maps one visit to one decision.

```mermaid
flowchart TD
  V[Visit target] --> B{Active block covers site?}
  B -- yes --> SB[showBlocked]
  B -- no --> E{Intervention enabled?}
  E -- no --> A0[allow]
  E -- yes --> L{source = leftAllBlocks?}
  L -- yes --> AG[allow + grant]
  L -- no --> AL{Allowance resolves to allowed?}
  AL -- yes --> A1[allow]
  AL -- no --> R{source = reminder?}
  R -- yes --> I[intervene]
  R -- no --> T{timing}
  T -- immediately --> I
  T -- delayed, window left --> W[waitDelay → reminder alarm]
  T -- delayed, window used --> I
  T -- alwaysAsk --> ASK[askDuration]
```

`intervene` carries `prompt = reIntervention` when re-intervention is on for the site; the overlay then shows the time picker after the exercise.

## 3. Overlay screens — `src/overlay/machine.ts`

```mermaid
stateDiagram-v2
  [*] --> hidden
  hidden --> intervention: showIntervention
  hidden --> durationPrompt: askDuration
  hidden --> reminder: showReminder
  hidden --> blocked: showBlocked
  intervention --> intervention: exerciseDone (buttons appear)
  intervention --> hidden: continue (prompt = none) / send continue
  intervention --> durationPrompt: continue (prompt = reIntervention)
  intervention --> closing: prevent / send prevent (tab closes)
  durationPrompt --> hidden: minutesPicked / send continue + minutes
  durationPrompt --> closing: prevent
  reminder --> hidden: Intervention / send check(source = reminder)
  reminder --> closing: Close
  blocked --> leaveBlockIntervention: Leave block (non-strict only)
  blocked --> closing: Close
  leaveBlockIntervention --> leaveBlockPrompt: Leave (after exercise)
  leaveBlockIntervention --> blocked: Keep block active
  leaveBlockPrompt --> hidden: minutesPicked / send leaveBlocks, then check
  blocked --> blocksCleared: blocksCleared
  blocksCleared --> hidden: after 1.8 s send check(source = leftAllBlocks)
  hidden --> hidden: allowed
```

Every transition in the background is logged as one JSON line (`allowance.transition`, `visit.decision`, `reminder.scheduled`, `reminder.fired`, `block.paused`, `block.quit`). Read them in the service worker console.
