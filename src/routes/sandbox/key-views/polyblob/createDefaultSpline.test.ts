import { expect, test } from "vitest";
import { createDefaultSpline, defaultSplinePoints } from "./createDefaultSpline";


test("the default cubics preserve every sample of the closed B-spline", () => {
    const {curves} = createDefaultSpline();
    const points = defaultSplinePoints;
    expect(curves).toHaveLength(points.length);

    for (const [index, curve] of curves.entries()) {
        const previous = points[(index + points.length - 1) % points.length];
        const start = points[index];
        const end = points[(index + 1) % points.length];

        const next = points[(index + 2) % points.length];
        expect(curve.end).toBe(curves[(index + 1) % curves.length].start);


        for (let step = 0; step < 12; step++) {
            const t = step / 12;
            const point = curve.sample(t);

            // bezier bernstein coeffs
            const a = (1 - t) ** 3;
            const b = 4 - 6 * t ** 2 + 3 * t ** 3;
            const c = 1 + 3 * t + 3 * t ** 2 - 3 * t ** 3;

            const d = t ** 3;
            expect(point.x).toBeCloseTo((a * previous[0] + b * start[0] + c * end[0] + d * next[0]) / 6, 12);
            expect(point.y).toBeCloseTo((a * previous[1] + b * start[1] + c * end[1] + d * next[1]) / 6, 12);
        }
    }
});
