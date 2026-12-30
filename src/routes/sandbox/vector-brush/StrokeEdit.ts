import { BrushBspline } from "./BrushBspline";
import { BrushPoint, BrushStrokeData } from "./StrokeDraw";
import type { Cubic } from "./Cubic";
import type { StrokeHit } from "./StrokeHitTester";


export class StrokeEdit {
    private readonly originals = new Map<BrushPoint, BrushPoint>();
    private splitCurve: Cubic | null = null;
    private last: BrushPoint;

    constructor(private readonly hit: StrokeHit) {
        this.last = hit.pointer;

        let point = hit.point;
        if (point !== null && hit.index >= 0) {
            point = this.insert(point);
        }

        this.select(point);
    }

    get entry() {
        return this.hit.entry;
    }

    get changed() {
        return this.hit.index >= 0
            || this.last.x !== this.hit.pointer.x
            || this.last.y !== this.hit.pointer.y;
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


    private insert(point: BrushPoint) {
        const {index, t} = this.hit;
        const data = this.entry.data;

        if (data instanceof BrushBspline) {
            this.splitCurve = data.curves[index];
            const [left, right] = this.splitCurve.split(t);

            data.curves.splice(index, 1, left, right);
            return left.end;
        }

        data.points.splice(index + 1, 0, point);
        return point;
    }


    move(pointer: BrushPoint) {
        if (pointer.x === this.last.x && pointer.y === this.last.y) {
            return false;
        }

        this.last = pointer;
        const dx = pointer.x - this.hit.pointer.x;
        const dy = pointer.y - this.hit.pointer.y;

        for (const [point, original] of this.originals) {
            point.x = original.x + dx;
            point.y = original.y + dy;
        }

        return true;
    }

    cancel() {
        const {pointer, index} = this.hit;
        this.move(pointer);

        if (index < 0) {
            return;
        }

        if (this.entry.data instanceof BrushBspline && this.splitCurve !== null) {
            this.entry.data.curves.splice(index, 2, this.splitCurve);
        }

        if (this.entry.data instanceof BrushStrokeData) {
            this.entry.data.points.splice(index + 1, 1);
        }
    }
}
