/**
 * Runs on every page at document_start. Asks the background whether this page needs an
 * intervention, and mounts the overlay in a closed shadow root when it does.
 */
import { createRoot, type Root } from "react-dom/client";
import { browser } from "wxt/browser";
import { createShadowRootUi } from "wxt/utils/content-script-ui/shadow-root";
import { defineContentScript } from "wxt/utils/define-content-script";
import { ToPageSchema, type ToBackground, type ToPage } from "../../lib/messages.ts";
import { Overlay, type OverlayHandle } from "../../overlay/Overlay.tsx";
import "./style.css";

function check(source: "navigation" | "reminder" | "leftAllBlocks"): void {
  const message: ToBackground = { kind: "check", url: location.href, source };
  browser.runtime.sendMessage(message).catch(() => undefined);
}

/** While the overlay is up, the page underneath must not play sound or scroll. */
function quietPage(on: boolean): void {
  document.documentElement.style.setProperty("overflow", on ? "hidden" : "");
  if (!on) return;
  for (const media of document.querySelectorAll<HTMLMediaElement>("video, audio")) {
    if (!media.paused) media.pause();
  }
}

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_start",
  cssInjectionMode: "ui",
  async main(ctx) {
    let handle: OverlayHandle | null = null;
    const queue: ToPage[] = [];
    let mounted = false;
    let visible = false;

    const ui = await createShadowRootUi<Root>(ctx, {
      name: "second-thought-overlay",
      // Inline host with no size: the overlay's own fixed root covers the page only while it renders.
      position: "inline",
      anchor: "html",
      append: "last",
      isolateEvents: true,
      // Closed in real use so pages cannot reach into the overlay; open in the e2e build so tests can click it.
      mode: import.meta.env.MODE === "e2e" ? "open" : "closed",
      onMount(container) {
        const root = createRoot(container);
        root.render(
          <Overlay
            register={(h) => {
              handle = h;
              for (const msg of queue.splice(0)) h.push(msg);
            }}
            onVisibleChange={(v) => {
              visible = v;
              quietPage(v);
            }}
          />,
        );
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });

    const deliver = (msg: ToPage): void => {
      if (!mounted) {
        if (msg.kind === "allowed" || msg.kind === "blocksCleared") return;
        ui.mount();
        mounted = true;
      }
      if (handle) handle.push(msg);
      else queue.push(msg);
    };

    browser.runtime.onMessage.addListener((raw: unknown) => {
      const parsed = ToPageSchema.safeParse(raw);
      if (parsed.success) deliver(parsed.data);
      return undefined;
    });

    // Media that starts while the overlay is up gets paused again.
    ctx.addEventListener(document, "play", () => visible && quietPage(true), { capture: true });

    // Single-page apps change the URL without a page load.
    ctx.addEventListener(window, "wxt:locationchange", () => check("navigation"));

    check("navigation");
  },
});
