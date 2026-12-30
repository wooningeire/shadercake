import { clamp } from "#lib/math.ts";
import { BrushBspline } from "./BrushBspline";
import { BrushStrokeData, interpolate, type BrushPoint } from "./StrokeDraw";
import type { StrokeEntry } from "./StrokeEntry";
import type { Cubic } from "./Cubic";


export class StrokeHit {
    constructor(
        readonly entry: StrokeEntry,
        readonly pointer: BrushPoint,
        readonly point: BrushPoint | null = null,
        readonly index = -1,
        readonly t = 0,
    ) {}

    get target() {
        return this.point ?? this.entry;
    }
}


export class StrokeHitTester {
    entry: StrokeEntry | null = null;

    private distance = Infinity;
    private index = -1;
    private t = 0;
    private point: BrushPoint | null = null;

    constructor(private readonly pointer: BrushPoint) {}


    hit(entry: StrokeEntry | null, insert = false) {
        if (entry === null) {
            return null;
        }

        if (!insert) {
            const point = this.controlPoint(entry);
            if (point !== null) {
                return new StrokeHit(entry, this.pointer, point);
            }
        }

        if (!this.test(entry)) {
            return null;
        }

        return this.strokeHit(entry, insert);
    }


    find(entries: readonly StrokeEntry[], insert = false) {
        this.entry = null;

        for (let i = entries.length - 1; i >= 0; i--) {
            if (this.test(entries[i])) {
                this.entry = entries[i];
                return this.strokeHit(this.entry, insert);
            }
        }

        return null;
    }


    private strokeHit(entry: StrokeEntry, insert: boolean) {
        if (!insert) {
            return new StrokeHit(entry, this.pointer);
        }

        if (this.t <= 0 || this.t >= 1) {
            return null;
        }

        return new StrokeHit(entry, this.pointer, this.position(entry), this.index, this.t);
    }


    private controlPoint({data}: StrokeEntry) {
        this.distance = 7;
        this.point = null;

        if (data instanceof BrushBspline) {
            for (const curve of data.curves) {
                this.checkPoint(curve.start);
                this.checkPoint(curve.end);

                this.checkPoint(curve.startTan);
                this.checkPoint(curve.endTan);
            }
        } else {
            for (const point of data.points) {
                this.checkPoint(point);
            }
        }

        return this.point;
    }

    private checkPoint(point: BrushPoint) {
        const distance = Math.hypot(point.x - this.pointer.x, point.y - this.pointer.y);

        if (distance < this.distance) {
            this.point = point;
            this.distance = distance;
        }
    }

    private position(entry: StrokeEntry) {
        if (entry.data instanceof BrushBspline) {
            return entry.data.curves[this.index].sample(this.t);
        }

        const points = entry.data.points;
        return interpolate(points[this.index], points[this.index + 1], this.t);
    }

    private test(entry: StrokeEntry) {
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
