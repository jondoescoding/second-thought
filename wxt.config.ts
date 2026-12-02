import stylex from "@stylexjs/unplugin";
import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "Second Thought",
    short_name: "Second Thought",
    description: "A mindful pause before distracting websites: breathing interventions, re-interventions, schedules and strict blocks.",
    homepage_url: "https://github.com/jondoescoding/second-thought",
    permissions: ["storage", "tabs", "alarms", "favicon"],
    host_permissions: ["<all_urls>"],
    web_accessible_resources: [{ resources: ["_favicon/*", "art/*"], matches: ["<all_urls>"] }],
    action: { default_title: "Second Thought" },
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
