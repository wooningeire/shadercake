import { clamp } from "#lib/math.ts";
import { BrushBspline } from "./BrushBspline";
import { BrushStrokeData, type BrushPoint } from "./BrushStroke";
import type { BrushstrokeEntry } from "./BrushstrokeEntry";
import type { Cubic } from "./Cubic";


export class StrokeHitTester {
    private distance = Infinity;
    index = -1;
    t = 0;

    constructor(private readonly pointer: BrushPoint) {}

    test(entry: BrushstrokeEntry) {
        const radius = Math.max(6, entry.data.brushWidth / 2);
        this.distance = radius;
        this.index = -1;

        if (entry.data instanceof BrushStrokeData) {
            const points = entry.data.points;

            for (let i = 1; i < points.length; i++) {
                this.segment(points[i - 1], points[i], i - 1, 0, 1);
            }

            if (points.length === 1) {
                this.segment(points[0], points[0], 0, 0, 1);
            }
        }

        if (entry.data instanceof BrushBspline) {
            for (let i = 0; i < entry.data.curves.length; i++) {
                this.curve(entry.data.curves[i], i, radius);
            }
        }

        return this.index >= 0;
    }


    private curve(curve: Cubic, index: number, radius: number) {
        const {start, startTan, endTan, end} = curve;
        const {x, y} = this.pointer;

        if (x < Math.min(start.x, startTan.x, endTan.x, end.x) - radius
            || x > Math.max(start.x, startTan.x, endTan.x, end.x) + radius
            || y < Math.min(start.y, startTan.y, endTan.y, end.y) - radius
            || y > Math.max(start.y, startTan.y, endTan.y, end.y) + radius) {
            return;
        }

        const count = Math.max(1, curve.nSamples());
        let previous = start;

        for (let i = 1; i <= count; i++) {
            const next = curve.sample(i / count);
            this.segment(previous, next, index, i - 1, count);

            previous = next;
        }
    }


    private segment(a: BrushPoint, b: BrushPoint, index: number, step: number, count: number) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const squared = dx * dx + dy * dy;

        const x = this.pointer.x - a.x;
        const y = this.pointer.y - a.y;
        let t = 0;

        if (squared > 0) {
            t = clamp((x * dx + y * dy) / squared, 0, 1);
        }

        const distance = Math.hypot(x - dx * t, y - dy * t);
        if (distance >= this.distance) return;

        this.distance = distance;
        this.index = index;
        this.t = (step + t) / count;
    }
}
