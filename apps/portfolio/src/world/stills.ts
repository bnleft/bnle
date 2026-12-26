import type { Light } from "./clock";

/** The moments the still pictures show, in US Central time. `art/stills.mjs` draws them. */
export const stillTimes: Record<Light, Date> = {
	day: new Date("2027-04-21T18:00:00Z"),
	sunset: new Date("2027-04-21T23:50:00Z"),
	night: new Date("2027-04-22T04:00:00Z"),
};
