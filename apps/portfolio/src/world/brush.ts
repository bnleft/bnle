export type Surface = CanvasRenderingContext2D;

export function surface(
	width: number,
	height: number,
	willRead = false,
): Surface {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext(
		"2d",
		willRead ? { willReadFrequently: true } : undefined,
	);
	if (!context) throw new Error("This browser can't draw on a canvas");
	return context;
}

export const INK = "#23263d";

export type Brush = ReturnType<typeof createBrush>;

/** Draws whole pixels. Everything it draws lands `offset` pixels to the side, which is how depth works. */
export function createBrush(first: Surface) {
	let scale = 1;
	let anchorX = 0;
	let anchorY = 0;

	const brush = {
		target: first,
		offset: 0,
		/** The colour of the light that catches the top edge of people. */
		rim: "#fff6c4",

		rect(x: number, y: number, width: number, height: number, color: string) {
			const { target, offset } = brush;
			target.fillStyle = color;
			if (scale === 1) {
				target.fillRect(
					Math.round(x) + offset,
					Math.round(y),
					Math.max(1, Math.round(width)),
					Math.max(1, Math.round(height)),
				);
				return;
			}
			const x1 = anchorX + Math.round((x - anchorX) * scale);
			const y1 = anchorY + Math.round((y - anchorY) * scale);
			const x2 = anchorX + Math.round((x + width - anchorX) * scale);
			const y2 = anchorY + Math.round((y + height - anchorY) * scale);
			target.fillRect(
				x1 + offset,
				y1,
				Math.max(1, x2 - x1),
				Math.max(1, y2 - y1),
			);
		},

		/** A rectangle with a one pixel ink line around it. */
		outlined(
			x: number,
			y: number,
			width: number,
			height: number,
			color: string,
		) {
			brush.rect(x - 1, y, width + 2, height, INK);
			brush.rect(x, y - 1, width, height + 2, INK);
			brush.rect(x, y, width, height, color);
		},

		/** Rows at `bottom` or lower are left out, which is how the sun sets behind the sea. */
		ellipse(
			x: number,
			y: number,
			radiusX: number,
			radiusY: number,
			color: string,
			bottom = Number.POSITIVE_INFINITY,
		) {
			const { target, offset } = brush;
			target.fillStyle = color;
			for (
				let row = Math.ceil(y - radiusY);
				row <= y + radiusY && row < bottom;
				row++
			) {
				const part = 1 - ((row - y) / radiusY) ** 2;
				if (part < 0) continue;
				const half = radiusX * Math.sqrt(part);
				const left = Math.round(x - half);
				target.fillRect(
					left + offset,
					row,
					Math.max(1, Math.round(x + half) - left),
					1,
				);
			}
		},

		/** Run `draw` see-through. */
		faded(alpha: number, draw: () => void) {
			brush.target.globalAlpha = alpha;
			draw();
			brush.target.globalAlpha = 1;
		},

		/** Run `draw` bigger or smaller, growing up from the point where it stands. */
		scaled(x: number, y: number, by: number, draw: () => void) {
			[anchorX, anchorY, scale] = [x, y, by];
			draw();
			scale = 1;
		},
	};
	return brush;
}
