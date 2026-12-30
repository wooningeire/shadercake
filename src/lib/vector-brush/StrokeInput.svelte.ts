import { brushPointFromEvent, type BrushPoint } from "./StrokeDraw";
import { StrokeEdit } from "./StrokeEdit";
import type { Stroke } from "./StrokeEntry";
import { StrokeHitTester } from "./StrokeHitTester";


export abstract class StrokeInput<T, Entry extends Stroke = Stroke> {
    private point = $state.raw<BrushPoint | null>(null);
    private insert = $state(false);
    private select = $state(false);

    private pointerId: number | null = null;
    protected edit: StrokeEdit<Entry> | null = null;
    protected stroke: T | null = null;

    constructor(protected readonly canvas: HTMLCanvasElement) {}

    abstract get selected(): Entry | null;
    protected abstract get entries(): readonly Entry[];
    protected abstract selectEntry(entry: Entry | null): void;

    protected abstract beginStroke(point: BrushPoint): T | null;
    protected abstract extendStroke(stroke: T, points: Iterable<BrushPoint>): void;
    protected abstract finishStroke(stroke: T, point: BrushPoint | null): void;

    protected abstract drawEdit(entry: Entry): void;
    protected commitEdit?(): void;


    get active() {
        return this.pointerId !== null;
    }

    readonly target = $derived.by(() => {
        if (this.point === null) {
            return null;
        }

        return this.hit(this.point);
    });

    private hit(point: BrushPoint, commit = false) {
        const tester = new StrokeHitTester<Entry>(point);
        if (!this.select) {
            return tester.hit(this.selected, this.insert);
        }

        const hit = tester.find(this.entries, this.insert);
        if (commit) {
            this.selectEntry(tester.entry);
        }

        return hit;
    }


    listenForStrokes(signal: AbortSignal) {
        const canvas = this.canvas;

        // TODO: we shouldn't control DOM here

        canvas.addEventListener("pointerdown", this.begin, {signal});
        canvas.addEventListener("pointermove", this.move, {signal});
        canvas.addEventListener("pointerup", this.end, {signal});

        canvas.addEventListener("pointercancel", this.end, {signal});
        canvas.addEventListener("lostpointercapture", this.end, {signal});
        canvas.addEventListener("pointerleave", this.clear, {signal});

        window.addEventListener("blur", this.clear, {signal});
        window.addEventListener("keydown", this.modifiers, {signal});
        window.addEventListener("keyup", this.modifiers, {signal});
    }


    private modifiers = (event: Pick<KeyboardEvent, "shiftKey" | "ctrlKey" | "metaKey">) => {
        this.insert = event.shiftKey;
        this.select = event.ctrlKey || event.metaKey;
    };

    private clear = () => {
        this.point = null;
    };

    private hover(event: PointerEvent) {
        if (event.pointerType === "touch" || event.buttons !== 0) {
            this.clear();
            return;
        }

        const point = brushPointFromEvent(event, this.canvas);
        if (point.x < 0 || point.y < 0 || point.x >= this.canvas.width || point.y >= this.canvas.height) {
            this.clear();
            return;
        }

        this.modifiers(event);
        this.point = point;
    }


    private begin = (event: PointerEvent) => {
        if (this.active || event.button !== 0 || !event.isPrimary) {
            return;
        }

        this.clear();
        this.modifiers(event);
        const point = brushPointFromEvent(event, this.canvas);

        const hit = this.hit(point, true);
        if (hit !== null) {
            this.edit = new StrokeEdit(hit);
            if (this.edit.changed) {
                this.drawEdit(hit.entry);
            }
        } else {
            if (this.select || this.insert) {
                return;
            }

            this.stroke = this.beginStroke(point);
            if (this.stroke === null) {
                return;
            }
        }

        this.pointerId = event.pointerId;
        this.canvas.setPointerCapture(event.pointerId);
    };

    private move = (event: PointerEvent) => {
        if (!this.active) {
            this.hover(event);
            return;
        }

        if (event.pointerId !== this.pointerId) {
            return;
        }

        if (this.edit !== null) {
            if (this.edit.move(brushPointFromEvent(event, this.canvas))) {
                this.drawEdit(this.edit.entry);
            }
        } else if (this.stroke !== null) {
            this.extendStroke(this.stroke, this.samples(event));
        }
    };

    private *samples(event: PointerEvent) {
        const coalesced = event.getCoalescedEvents?.();

        if (!coalesced?.length) {
            yield brushPointFromEvent(event, this.canvas);
            return;
        }

        for (const sample of coalesced) {
            yield brushPointFromEvent(sample, this.canvas);
        }
    }


    private end = (event: PointerEvent) => {
        if (event.pointerId !== this.pointerId) {
            return;
        }

        if (event.type === "pointerup") {
            this.finish(brushPointFromEvent(event, this.canvas));
            this.hover(event);
        } else {
            this.cancel();
        }
    };

    cancel() {
        this.clear();
        this.finish(null);
    }

    private finish(point: BrushPoint | null) {
        const pointerId = this.pointerId;
        this.pointerId = null;

        if (pointerId !== null && this.canvas.hasPointerCapture(pointerId)) {
            this.canvas.releasePointerCapture(pointerId);
        }

        if (this.edit !== null) {
            this.finishEdit(this.edit, point);
            this.edit = null;
        } else if (this.stroke !== null) {
            this.finishStroke(this.stroke, point);
            this.stroke = null;
        }
    }

    private finishEdit(edit: StrokeEdit<Entry>, point: BrushPoint | null) {
        if (point === null) {
            if (edit.changed) {
                edit.cancel();
                this.drawEdit(edit.entry);
            }

            return;
        }

        if (edit.move(point)) {
            this.drawEdit(edit.entry);
        }

        if (edit.changed) {
            this.commitEdit?.();
        }
    }
}
