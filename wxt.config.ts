import stylex from "@stylexjs/unplugin";
import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "only-one-sec",
    short_name: "only-one-sec",
    description: "A mindful pause before distracting websites.",
    permissions: ["storage", "tabs", "alarms", "favicon"],
    host_permissions: ["<all_urls>"],
    web_accessible_resources: [{ resources: ["_favicon/*", "art/*"], matches: ["<all_urls>"] }],
    action: { default_title: "only-one-sec" },
  },
  vite: () => ({
    plugins: [
      stylex.vite({
        devMode: "off",
        useCSSLayers: false,
        // Pages share one stylesheet chunk; the content script has its own content.css.
        cssInjectionTarget: (fileName: string) => fileName.includes("content-scripts/") || !/assets\/(popup|options)-/.test(fileName),
      }),
    ],
  }),
});
