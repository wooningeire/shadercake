import { StrokeInput } from "#lib/vector-brush/StrokeInput.svelte.ts";
import { StrokeDraw, type BrushPoint } from "#lib/vector-brush/StrokeDraw.ts";
import type { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import type { GpuControlPointsRenderManager } from "#lib/vector-brush/GpuControlPointsRenderManager.ts";
import type { DrawingState } from "./DrawingState.svelte";
import type { GpuBrushRenderManager } from "./brush-render/GpuBrushRenderManager";


export class BrushInput extends StrokeInput<StrokeDraw> {
    private preview: StrokeEntry | null = null;

    constructor(
        canvas: HTMLCanvasElement,
        private readonly context: GPUCanvasContext,
        private readonly controls: GpuControlPointsRenderManager,
        private readonly brush: GpuBrushRenderManager,
        private readonly drawing: DrawingState,
    ) {
        super(canvas);
    }

    get selected() {
        return this.drawing.selected;
    }

    protected get entries() {
        return this.drawing.entries;
    }

    protected selectEntry(entry: StrokeEntry | null) {
        this.drawing.selected = entry;
    }


    showSelection() {
        this.controls.select(this.selected);
        this.controls.highlight(this.target);

        this.brush.draw({
            output: this.context.getCurrentTexture(),
            resetStroke: this.preview === null && this.stroke === null,
        });
    }


    protected beginStroke(point: BrushPoint) {
        if (this.preview !== null) {
            this.brush.draw({
                output: this.context.getCurrentTexture(),
                commitStroke: true,
            });

            this.preview = null;
        }

        const stroke = new StrokeDraw(point, this.drawing.brushWidthBase);
        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: [stroke.createFirstDab()],
            resetStroke: true,
        });

        return stroke;
    }

    protected extendStroke(stroke: StrokeDraw, points: Iterable<BrushPoint>) {
        const {dabs, replaceFirstDab} = stroke.extend(points);
        if (dabs.length > 0) {
            this.brush.draw({
                output: this.context.getCurrentTexture(),
                dabs,
                resetStroke: replaceFirstDab,
            });
        }
    }

    protected finishStroke(stroke: StrokeDraw, point: BrushPoint | null) {
        const points: BrushPoint[] = [];
        if (point !== null) {
            points.push(point);
        }

        const {dabs, replaceFirstDab} = stroke.extend(points, true);
        const spline = this.drawing.finishStroke(stroke.data);

        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: spline?.constructDabs() ?? dabs,
            resetStroke: spline !== null || replaceFirstDab,
            commitStroke: true,
        });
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


    protected drawEdit(entry: StrokeEntry) {
        if (this.preview !== entry) {
            this.drawBackground(entry);
        }

        this.controls.select(this.selected, true);
        this.brush.draw({
            output: this.context.getCurrentTexture(),
            dabs: entry.constructDabs(),
            resetStroke: true,
        });
    }

    protected commitEdit() {
        this.drawing.updateMarkup();
    }
}
