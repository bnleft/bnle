import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

/** A page that plays through everything the world can do. Only there while developing. */
const checkPage = {
	name: "check-page",
	hooks: {
		"astro:config:setup": ({ command, injectRoute }) => {
			if (command === "dev")
				injectRoute({ pattern: "/check", entrypoint: "./dev/check.astro" });
		},
	},
};

export default defineConfig({
	site: "https://bryantleft.com",
	integrations: [sitemap(), checkPage],
	vite: {
		plugins: [tailwindcss()],
	},
});
