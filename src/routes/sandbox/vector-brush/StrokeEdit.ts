import { BrushBspline } from "./BrushBspline";
import { BrushPoint, BrushStrokeData, interpolate } from "./BrushStroke";
import type { BrushstrokeEntry } from "./BrushstrokeEntry";
import type { Cubic } from "./Cubic";
import { StrokeHitTester } from "./StrokeHitTester";


class ControlPointHitTester {
    private distance = 7;
    point: BrushPoint | null = null;

    constructor(private readonly pointer: BrushPoint) {}

    test(point: BrushPoint) {
        const distance = Math.hypot(point.x - this.pointer.x, point.y - this.pointer.y);

        if (distance < this.distance) {
            this.point = point;
            this.distance = distance;
        }
    }


    find(entry: BrushstrokeEntry) {
        if (entry.data instanceof BrushBspline) {
            for (const curve of entry.data.curves) {
                this.test(curve.start);
                this.test(curve.end);

                this.test(curve.startTan);
                this.test(curve.endTan);
            }
        }

        if (entry.data instanceof BrushStrokeData) {
            for (const point of entry.data.points) {
                this.test(point);
            }
        }

        return this.point;
    }
}


export class StrokeEdit {
    private readonly originals = new Map<BrushPoint, BrushPoint>();
    private splitCurve: Cubic | null = null;
    private insertedAt = -1;
    private last: BrushPoint;

    constructor(
        readonly entry: BrushstrokeEntry,
        private readonly start: BrushPoint,
    ) {
        this.last = start;
    }

    get changed() {
        return this.insertedAt >= 0
            || this.last.x !== this.start.x
            || this.last.y !== this.start.y;
    }


    begin({
        insert,
        translate,
    }: {
        insert: boolean,
        translate: boolean,
    }) {
        if (!insert && !translate) {
            const point = new ControlPointHitTester(this.start).find(this.entry);

            if (point !== null) {
                this.select(point);
                return true;
            }
        }

        if (translate && !insert) {
            this.select(null);
            return true;
        }

        const hit = new StrokeHitTester(this.start);
        if (!hit.test(this.entry)) {
            return false;
        }

        if (insert) {
            return this.insert(hit);
        }

        this.select(null);
        return true;
    }


    private track(point: BrushPoint) {
        this.originals.set(point, new BrushPoint(point.x, point.y, point.pressure));
    }

    private select(point: BrushPoint | null) {
        if (point !== null) {
            this.track(point);
        }

        if (this.entry.data instanceof BrushBspline) {
            for (const curve of this.entry.data.curves) {
                if (point === null || point === curve.start) {
                    this.track(curve.start);
                    this.track(curve.startTan);
                }

                if (point === null || point === curve.end) {
                    this.track(curve.end);
                    this.track(curve.endTan);
                }
            }
        }

        if (this.entry.data instanceof BrushStrokeData && point === null) {
            for (const sample of this.entry.data.points) {
                this.track(sample);
            }
        }
    }


    private insert({index, t}: StrokeHitTester) {
        if (t <= 0 || t >= 1) return false;

        if (this.entry.data instanceof BrushBspline) {
            const curves = this.entry.data.curves;
            this.splitCurve = curves[index];

            const [left, right] = this.splitCurve.split(t);
            curves.splice(index, 1, left, right);

            this.select(left.end);
        }

        if (this.entry.data instanceof BrushStrokeData) {
            const points = this.entry.data.points;
            const a = points[index];
            const b = points[index + 1];

            const point = interpolate(a, b, t);
            points.splice(index + 1, 0, point);
            this.track(point);
        }

        this.insertedAt = index;
        return true;
    }


    move(pointer: BrushPoint) {
        if (pointer.x === this.last.x && pointer.y === this.last.y) {
            return false;
        }

        this.last = pointer;
        const dx = pointer.x - this.start.x;
        const dy = pointer.y - this.start.y;

        for (const [point, original] of this.originals) {
            point.x = original.x + dx;
            point.y = original.y + dy;
        }

        return true;
    }

    cancel() {
        this.move(this.start);

        if (this.insertedAt < 0) {
            return;
        }

        if (this.entry.data instanceof BrushBspline && this.splitCurve !== null) {
            this.entry.data.curves.splice(this.insertedAt, 2, this.splitCurve);
        }

        if (this.entry.data instanceof BrushStrokeData) {
            this.entry.data.points.splice(this.insertedAt + 1, 1);
        }
    }
}
