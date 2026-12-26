import assert from "node:assert/strict";
import { test } from "node:test";
import { clockText, skyAt } from "../src/world/clock.ts";

const hourAt = (iso: string) => skyAt(new Date(iso)).hour;
const near = (actual: number, expected: number) =>
	assert.ok(
		Math.abs(actual - expected) < 0.001,
		`${actual} is not ${expected}`,
	);
/** The moment it is `hour` o'clock in Chicago, standard time, on a day of 2027. */
const standard = (month: number, day: number, hour: number) =>
	new Date(Date.UTC(2027, month - 1, day, hour + 6));

test("the clock is US Central, in summer and winter time", () => {
	near(hourAt("2026-07-01T18:00:00Z"), 13);
	near(hourAt("2026-12-26T18:00:00Z"), 12);
	near(hourAt("2026-12-26T06:00:00Z"), 0);
});

test("the clock is right on both sides of a daylight saving change", () => {
	near(hourAt("2027-03-14T07:59:00Z"), 1 + 59 / 60);
	near(hourAt("2027-03-14T08:01:00Z"), 3 + 1 / 60);
	near(hourAt("2027-11-07T06:59:00Z"), 1 + 59 / 60);
	near(hourAt("2027-11-07T07:01:00Z"), 1 + 1 / 60);
});

test("noon is day and midnight is night, all year", () => {
	for (let month = 1; month <= 12; month++) {
		assert.equal(
			skyAt(standard(month, 21, 12)).light,
			"day",
			`noon in month ${month}`,
		);
		assert.equal(
			skyAt(standard(month, 21, 0)).light,
			"night",
			`midnight in month ${month}`,
		);
	}
});

test("the sun comes up at about the real time for the season", () => {
	const sunrise = (month: number, day: number) => {
		const midnight = new Date(
			Date.UTC(2027, month - 1, day, month === 6 ? 5 : 6),
		).getTime();
		for (let minute = 0; minute < 720; minute++) {
			const sky = skyAt(new Date(midnight + minute * 60_000));
			if (sky.altitude > 0) return sky.hour;
		}
		throw new Error("the sun never came up");
	};
	const [june, december] = [sunrise(6, 21), sunrise(12, 21)];
	assert.ok(june > 5.25 && june < 6.5, `June: ${june}`);
	assert.ok(december > 6.75 && december < 7.75, `December: ${december}`);
});

test("the light is always a full mix, and its name is the strongest part", () => {
	for (let hour = 0; hour < 365 * 24; hour += 5) {
		const { mix, light } = skyAt(new Date(Date.UTC(2027, 0, 1, hour, 20)));
		assert.ok(Math.abs(mix.day + mix.sunset + mix.night - 1) < 1e-9);
		assert.ok(
			Math.min(mix.day, mix.night) === 0,
			"day and night never mix directly",
		);
		assert.equal(mix[light], Math.max(mix.day, mix.sunset, mix.night));
	}
});

test("a shift moves the clock and wraps past midnight", () => {
	const noon = new Date("2026-12-26T18:00:00Z");
	near(skyAt(noon, 12).hour, 0);
	assert.equal(skyAt(noon, 12).light, "night");
});

test("the clock works on its own, so the page can run it before anything else loads", () => {
	const alone = new Function(
		`return (${skyAt.toString()})(new Date("2026-12-26T18:00:00Z")).light`,
	);
	assert.equal(alone(), "day");
});

test("times read like times", () => {
	assert.equal(clockText(0.05), "12:03 AM");
	assert.equal(clockText(13.5), "1:30 PM");
});
