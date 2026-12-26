/** Fast screens don't need more than about 60 pictures a second. */
const SHORTEST_STEP = 1 / 75;
/** When pictures take longer than this on average, draw half as many. */
const TOO_SLOW = 1 / 41;
/** Drawing half as many, wait out a gap shorter than this. A gap of 1/30 is already half as many. */
const HALF_STEP = 1 / 45;

/** Decides, each time the browser is ready, whether to draw. `seconds` is the time since the last picture. */
export function createPace() {
	let average = 1 / 60;
	let halved = false;
	return (seconds: number) => {
		if (seconds < SHORTEST_STEP) return false;
		// A gap this long means the page was in the background, which says nothing about speed.
		if (seconds < 0.25 && !halved) {
			average += (seconds - average) / 120;
			halved = average > TOO_SLOW;
		}
		return !halved || seconds >= HALF_STEP;
	};
}
