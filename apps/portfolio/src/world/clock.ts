export type Light = "day" | "sunset" | "night";

export type Sky = {
	/** Hour of the day in Chicago, 0 to 24, with minutes as a fraction. */
	hour: number;
	/** How high the sun is: 1 straight up, 0 on the horizon, negative below it. */
	altitude: number;
	/** Where the moon is in its month: 0 new, 0.5 full. */
	phase: number;
	/** How much of each painting to show. Adds up to 1. */
	mix: Record<Light, number>;
	/** The strongest part of the mix. */
	light: Light;
};

/**
 * The sky over US Central time. `shift` moves the clock forward by hours.
 *
 * This function must not use anything outside itself: the page also copies its source into a small
 * script that picks the right still picture before anything else has loaded.
 */
export function skyAt(now: Date, shift = 0): Sky {
	const latitude = (36 * Math.PI) / 180;
	const smooth = (from: number, to: number, value: number) => {
		const part = Math.max(0, Math.min(1, (value - from) / (to - from)));
		return part * part * (3 - 2 * part);
	};
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: "America/Chicago",
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(now);
	const read = (type: string) =>
		Number(parts.find((part) => part.type === type)?.value);
	const [year, month, day, hours, minutes, seconds] = [
		read("year"),
		read("month"),
		read("day"),
		read("hour"),
		read("minute"),
		read("second"),
	];
	const local = Date.UTC(year, month - 1, day, hours, minutes, seconds);
	const offset = Math.round((local - now.getTime()) / 36e5);
	const dayOfYear = (local - Date.UTC(year, 0, 0)) / 864e5;

	const hour = (hours + minutes / 60 + seconds / 3600 + shift) % 24;
	const tilt = -0.4093 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
	const solarNoon = 12.1 + offset + 6;
	const altitude =
		Math.sin(latitude) * Math.sin(tilt) +
		Math.cos(latitude) *
			Math.cos(tilt) *
			Math.cos(((hour - solarNoon) * Math.PI) / 12);
	const phase =
		((now.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588) % 1;

	// In steps of a fortieth, so the painting is only blended again when the light has really changed.
	const daylight = Math.round(smooth(0.1, 0.32, altitude) * 40) / 40;
	const night = Math.round((1 - smooth(-0.24, -0.05, altitude)) * 40) / 40;
	const mix = { day: daylight, sunset: 1 - daylight - night, night };
	const strongest = Math.max(mix.day, mix.sunset, mix.night);
	return {
		hour,
		altitude,
		phase,
		mix,
		light:
			mix.day === strongest
				? "day"
				: mix.night === strongest
					? "night"
					: "sunset",
	};
}

/** 13.5 becomes "1:30 PM". */
export function clockText(hour: number) {
	const whole = Math.floor(hour);
	const minutes = Math.floor((hour - whole) * 60 + 1e-6);
	return `${whole % 12 || 12}:${String(minutes).padStart(2, "0")} ${whole < 12 ? "AM" : "PM"}`;
}
