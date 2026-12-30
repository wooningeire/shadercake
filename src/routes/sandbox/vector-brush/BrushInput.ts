import type { DrawingState } from "./DrawingState.svelte";
import { BrushHover } from "./BrushHover.svelte";
import { StrokeDraw, brushPointFromEvent, type BrushPoint } from "./StrokeDraw";
import type { StrokeEntry } from "./StrokeEntry";
import { StrokeEdit } from "./StrokeEdit";
import { StrokeHitTester } from "./StrokeHitTester";
import type { GpuBrushRenderManager } from "./brush-render/GpuBrushRenderManager";
import type { GpuControlPointsRenderManager } from "./brush-render/GpuControlPointsRenderManager";


export class BrushInput {
    private readonly hover: BrushHover;
    private pointerId: number | null = null;
    private activeAction: StrokeDraw | StrokeEdit | null = null;
    private preview: StrokeEntry | null = null;

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly context: GPUCanvasContext,
        private readonly controls: GpuControlPointsRenderManager,
        private readonly brush: GpuBrushRenderManager,
        private readonly drawing: DrawingState,
    ) {
        this.hover = new BrushHover(canvas, drawing);
    }


    showSelection() {
        this.controls.select(this.drawing.selected);
        this.controls.highlight(this.hover.target);

        this.brush.draw({
            output: this.context.getCurrentTexture(),
            resetStroke: this.preview === null && !(this.activeAction instanceof StrokeDraw),
        });
    }


    listenForStrokes(signal: AbortSignal) {
        const canvas = this.canvas;

        // TODO: we shouldn't control DOM here

        canvas.addEventListener("pointerdown", this.begin, {signal});
        canvas.addEventListener("pointermove", this.move, {signal});

        canvas.addEventListener("pointerup", this.end, {signal});
        canvas.addEventListener("pointercancel", this.end, {signal});
        canvas.addEventListener("lostpointercapture", this.end, {signal});
        this.hover.listen(signal);
    }


    private begin = (event: PointerEvent) => {
        if (this.activeAction !== null || event.button !== 0) return;

        this.hover.clear();
        const point = brushPointFromEvent(event, this.canvas);
        const select = event.ctrlKey || event.metaKey;

        this.activeAction = this.beginEdit(point, event.shiftKey, select);
        if (this.activeAction === null && (select || event.shiftKey)) return;


        this.pointerId = event.pointerId;
        this.canvas.setPointerCapture(event.pointerId);

        if (this.activeAction === null) {
            this.beginStroke(new StrokeDraw(point, this.drawing.brushWidthBase));
        }
    };


    private beginStroke(stroke: StrokeDraw) {
        if (this.preview !== null) {
            this.brush.draw({
                output: this.context.getCurrentTexture(),
                commitStroke: true,
            });

            this.preview = null;
        }

        this.activeAction = stroke;
        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: [stroke.createFirstDab()],
            resetStroke: true,
        });
    }

    private beginEdit(point: BrushPoint, insert: boolean, select: boolean) {
        const tester = new StrokeHitTester(point);
        const hit = this.drawing.hit(tester, insert, select);

        if (select) {
            this.drawing.selected = tester.entry;
        }

        if (hit === null) {
            return null;
        }

        const edit = new StrokeEdit(hit);
        if (edit.changed) {
            this.drawEdit(edit);
        }

        return edit;
    }


    private drawBackground(excluded: StrokeEntry) {
        this.controls.select(null);
        this.brush.clearCommitted();

        const output = this.context.getCurrentTexture();
        for (const entry of this.drawing.entries) {
            if (entry !== excluded) {
                this.brush.draw({
                    output,
                    dabs: entry.constructDabs(),
                    resetStroke: true,
                    commitStroke: true,
                });
            }
        }

        this.preview = excluded;
    }


    private drawEdit(edit: StrokeEdit) {
        if (this.preview !== edit.entry) {
            this.drawBackground(edit.entry);
        }

        this.controls.select(this.drawing.selected, true);
        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: edit.entry.constructDabs(),
            resetStroke: true,
        });
    }


    private move = (event: PointerEvent) => {
        if (this.activeAction === null) {
            this.hover.update(event);
            return;
        }

        if (this.pointerId !== event.pointerId) {
            return;
        }

        if (this.activeAction instanceof StrokeEdit) {
            if (this.activeAction.move(brushPointFromEvent(event, this.canvas))) {
                this.drawEdit(this.activeAction);
            }

            return;
        }

        const points = this.samples(event);
        const {dabs, replaceFirstDab} = this.activeAction.extend(points);

        if (dabs.length > 0) {
            this.brush.draw({
                output: this.context.getCurrentTexture(),
                dabs,
                resetStroke: replaceFirstDab,
            });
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
        if (this.pointerId !== event.pointerId || this.activeAction === null) {
            return;
        }

        const active = this.activeAction;
        this.activeAction = null;
        this.pointerId = null;

        if (event.type === "pointerup") {
            this.hover.update(event);
        }

        if (active instanceof StrokeEdit) {
            this.finishEdit(active, event);
            return;
        }

        this.finishStroke(active, event);
    };

    private finishEdit(edit: StrokeEdit, event: PointerEvent) {
        if (event.type !== "pointerup") {
            if (edit.changed) {
                edit.cancel();
                this.drawEdit(edit);
            }

            return;
        }

        if (edit.move(brushPointFromEvent(event, this.canvas))) {
            this.drawEdit(edit);
        }

        if (edit.changed) {
            this.drawing.updateMarkup();
        }
    }


    private finishStroke(active: StrokeDraw, event: PointerEvent) {
        const points: BrushPoint[] = [];
        if (event.type === "pointerup") {
            points.push(brushPointFromEvent(event, this.canvas));
        }

        const {dabs, replaceFirstDab} = active.extend(points, true);
        const spline = this.drawing.finishStroke(active.data);

        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: spline?.constructDabs() ?? dabs,
            resetStroke: spline !== null || replaceFirstDab,
            commitStroke: true,
        });
    }
}
