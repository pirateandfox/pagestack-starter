import { defineConfig } from "astro/config";
import site from "./src/data/site.json" with { type: "json" };

// The editor (PageStack) loads only when asked for: `EDITOR=dev astro dev` (npm run dev:editor)
// locally, and `EDITOR=1 astro build` (npm run build) for the site on Cloudflare: one Worker that
// serves the built site as static files and runs the editor at /edit. Public pages never run any
// code. Plain `astro dev` / `astro build` never import it.
// Explicit values only: $EDITOR is also the shell's default text editor.
const editor = process.env.EDITOR === "dev" || process.env.EDITOR === "1";
const deployed = process.env.EDITOR === "1";
const { default: pagestack } = editor ? await import("@pirateandfox/pagestack") : {};
const { default: cloudflare } = deployed ? await import("@astrojs/cloudflare") : {};

/**
 * Every block in the library, one after another, with a labelled bar above each and a theme
 * switcher: /blocks while developing, /edit/blocks (signed in) on the site. Never public.
 */
function allBlocksPage() {
  return {
    name: "starter:all-blocks",
    hooks: {
      "astro:config:setup": ({ command, injectRoute }) => {
        if (command === "dev" || editor) {
          injectRoute({ pattern: deployed ? "/edit/blocks" : "/blocks", entrypoint: "./src/editor/AllBlocks.astro", prerender: false });
        }
      },
    },
  };
}

export default defineConfig({
  session: false, // PageStack keeps no Astro sessions; without this the Cloudflare adapter adds a SESSION KV binding that preview builds can't provision
  site: "https://example.com",
  output: "static",
  devToolbar: { enabled: false },
  trailingSlash: "ignore",
  ...(cloudflare ? { adapter: cloudflare({ prerenderEnvironment: "node", imageService: "passthrough" }) } : {}),
  integrations: [
    allBlocksPage(),
    ...(editor
      ? [
          pagestack({
            renderer: "./src/components/SectionPage.astro",
            sections: "./src/sections/index.ts",
            siteName: site.name,
            // Locally: no sign-in, saves write straight to the working tree. On the site: sign in
            // with GitHub or a passkey; saves are commits to `staging`, and Publish puts them on
            // `main`, which the site is built from. The repository is the one this was cloned from.
            auth: deployed ? "passkey" : "none",
            storage: deployed ? "github" : "local",
            github: { branch: "staging", live: "main" },
            // Articles and events open on their real page in the editor.
            previews: { articles: "./src/editor/previews/Article.astro", events: "./src/editor/previews/Event.astro" },
            // List pages that Browse shows with saved changes before they're published.
            liveRoutes: ["/", "/journal", "/events"],
          }),
        ]
      : []),
  ],
});
