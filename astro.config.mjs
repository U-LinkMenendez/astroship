import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import icon from "astro-icon";
import directPrivacyPage from "./scripts/direct-privacy-page.mjs";

// Publish only the public U Link pages intended for search.
const sitemapPaths = new Set([
  "/",
  "/about",
  "/contact",
  "/pricing",
  "/quirofanos",
  "/consultorios",
  "/rescue",
  "/verify",
  "/organizar-informacion-equipo",
]);

// https://astro.build/config
export default defineConfig({
  site: "https://menendez.lat",
  integrations: [
    directPrivacyPage(),
    mdx(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname;
        return sitemapPaths.has(pathname.replace(/\/$/, "") || "/");
      },
    }),
    icon(),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
