import { BrushPoint, interpolate } from "./BrushStroke";


/**
 * a cubic bezier
 */
export class Cubic {
    constructor(
        readonly start: BrushPoint,
        readonly startTan: BrushPoint,
        readonly endTan: BrushPoint,
        readonly end: BrushPoint,
    ) {}

    sample(t: number) {
        const u = 1 - t;

        const startWeight = u * u * u;
        const startTanWeight = 3 * u * u * t;
        const endTanWeight = 3 * u * t * t;
        const endWeight = t * t * t;

        const point = new BrushPoint();
        for (const key of ["x", "y", "pressure"] as const) {
            point[key] = startWeight * this.start[key]
                + startTanWeight * this.startTan[key]
                + endTanWeight * this.endTan[key]
                + endWeight * this.end[key];
        }

        return point;
    }


    /**
     * heuristic for the number of times to sample this bezier
     * @returns 
     */
    nSamples() {
        const length = Math.hypot(this.start.x - this.startTan.x, this.start.y - this.startTan.y)
            + Math.hypot(this.startTan.x - this.endTan.x, this.startTan.y - this.endTan.y)
            + Math.hypot(this.endTan.x - this.end.x, this.endTan.y - this.end.y);

        return Math.ceil(length);
    }

    split(t: number) {
        const a = interpolate(this.start, this.startTan, t);
        const b = interpolate(this.startTan, this.endTan, t);
        const c = interpolate(this.endTan, this.end, t);

        const left = interpolate(a, b, t);
        const right = interpolate(b, c, t);
        const knot = interpolate(left, right, t);

        return [
            new Cubic(this.start, a, left, knot),
            new Cubic(knot, right, c, this.end),
        ] as const;
    }
}
