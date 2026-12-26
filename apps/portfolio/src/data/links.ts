export type ProjectId =
	| "left"
	| "macroni"
	| "bloxed"
	| "mints"
	| "shapens"
	| "ogling"
	| "bruhs";

export type Project = {
	id: ProjectId;
	/** What the sign says. Its letters must exist in `src/world/letters.ts`. */
	name: string;
	href: string;
	description: string;
	/** A file in `src/assets/projects/`, without `.svg`. Replace the file when a logo changes. */
	icon: string;
	/** Part of the Left Automated studio, which gets a black sign. */
	studio?: "left";
};

export type Profile = {
	name: string;
	href: string;
	/** A file in `src/assets/`, without `.svg`. */
	icon: string;
};

export const projects: Project[] = [
	{
		id: "left",
		name: "Left Automated",
		href: "https://leftautomated.com/",
		description: "Gaming studio",
		icon: "leftautomated",
		studio: "left",
	},
	{
		id: "macroni",
		name: "macroni.app",
		href: "https://www.macroni.app/",
		description: "Desktop automation",
		icon: "macroni",
		studio: "left",
	},
	{
		id: "bloxed",
		name: "bloxed.ai",
		href: "https://bloxed.ai/",
		description: "AI studio for Roblox",
		icon: "bloxed",
		studio: "left",
	},
	{
		id: "mints",
		name: "mints.gg",
		href: "https://mints.gg/",
		description: "TCG collections, prices, and deals",
		icon: "mints",
	},
	{
		id: "shapens",
		name: "Shapens",
		href: "https://shapens.com/",
		description: "Robotics and agents lab",
		icon: "shapens",
	},
	{
		id: "ogling",
		name: "ogling.ai",
		href: "https://ogling.ai/",
		description: "Manga translation",
		icon: "ogling",
	},
	{
		id: "bruhs",
		name: "bruhs.dev",
		href: "https://bruhs.dev/",
		description: "Home of bruhs.ai, Bruhs Design, and Outside",
		icon: "bruhs",
	},
];

/** In the order their planks hang on the signpost, from the top. */
export const profiles: Profile[] = [
	{ name: "GitHub", href: "https://github.com/bnleft", icon: "github" },
	{
		name: "LinkedIn",
		href: "https://www.linkedin.com/in/bnle",
		icon: "linkedin",
	},
	{ name: "X", href: "https://x.com/bnleft", icon: "x" },
	{ name: "Kaggle", href: "https://www.kaggle.com/bnleft", icon: "kaggle" },
	{
		name: "Hugging Face",
		href: "https://huggingface.co/bnle",
		icon: "huggingface",
	},
];

/** The name a visit is recorded under. */
export const destination = (href: string) =>
	new URL(href).hostname.replace(/^www\./, "");
