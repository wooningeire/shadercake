import { StrokeInput } from "#lib/vector-brush/StrokeInput.svelte.ts";
import { BrushStrokeData, type BrushPoint } from "#lib/vector-brush/StrokeDraw.ts";
import type { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import type { GpuControlPointsRenderManager } from "#lib/vector-brush/GpuControlPointsRenderManager.ts";
import { store } from "../Store.svelte";
import { SKETCH_VIEWS } from "../polyblob/meshesByAxis";
import type { OrthoView, Polyblob } from "../polyblob/Polyblob.svelte";
import { Silhouette } from "../polyblob/Silhouette.svelte";
import { createSketchPreviewStrip, type SketchProjection } from "./sketchOutline";
import type { OrbitCanvasState } from "./OrbitCanvasState.svelte";


class Outline extends BrushStrokeData {
    constructor(
        readonly owner: Polyblob,
        readonly view: OrthoView,
        point: BrushPoint,
    ) {
        point.pressure = 0;
        super(1, point);
    }

    append(point: BrushPoint) {
        const previous = this.points[this.points.length - 1];
        if (previous.x !== point.x || previous.y !== point.y) {
            point.pressure = 0;
            this.points.push(point);
        }
    }
}


export class SilhouetteInput extends StrokeInput<Outline> {
    private projection: SketchProjection | null = null;

    constructor(
        canvas: HTMLCanvasElement,
        private readonly state: OrbitCanvasState,
        private readonly polyblobs: ReadonlyMap<string, Polyblob>,
        private readonly controls: GpuControlPointsRenderManager,
    ) {
        super(canvas);
    }

    showSelection() {
        const selected = this.selected;
        if (this.edit && this.edit.entry !== selected) {
            this.cancel();
        }

        const projection = this.state.projection;
        this.controls.select(selected, projection !== this.projection);
        this.projection = projection;

        this.controls.highlight(this.target);
    }

    private outline(owner: Polyblob | null) {
        const view = this.state.currentOrthoView;
        if (!view || !owner) {
            return null;
        }

        const outline = owner.views.get(view);
        if (outline instanceof Silhouette) {
            outline.project(this.state.projection);
            return outline;
        }

        return null;
    }

    get selected() {
        return this.outline(store.selectedPolyblob);
    }

    protected readonly entries = $derived.by(() => {
        const entries: Silhouette[] = [];
        for (const owner of this.polyblobs.values()) {
            const outline = this.outline(owner);
            if (outline !== null) {
                entries.push(outline);
            }
        }

        return entries;
    });

    protected selectEntry(entry: StrokeEntry | null) {
        const view = this.state.currentOrthoView;
        if (entry instanceof Silhouette) {
            store.selectedPolyblob = entry.owner;
        } else if (view && SKETCH_VIEWS.includes(view)) {
            store.selectedPolyblob = null;
        }
    }


    protected beginStroke(point: BrushPoint) {
        const owner = store.selectedPolyblob;
        const view = this.state.currentOrthoView;
        if (!owner || !view || !SKETCH_VIEWS.includes(view)) {
            return null;
        }

        return new Outline(owner, view, point);
    }

    protected extendStroke(stroke: Outline, points: Iterable<BrushPoint>) {
        for (const point of points) {
            stroke.append(point);
        }

        this.state.sketchPreviewStrip = createSketchPreviewStrip(stroke.points, this.canvas);
    }

    protected finishStroke(stroke: Outline, point: BrushPoint | null) {
        this.state.sketchPreviewStrip = null;
        if (!point || stroke.owner !== store.selectedPolyblob || stroke.view !== this.state.currentOrthoView) {
            return;
        }

        stroke.append(point);
        const outline = Silhouette.fit(stroke.owner, stroke, this.state.projection);

        if (outline !== null) {
            stroke.owner.views.set(stroke.view, outline);
        }
    }

    protected drawEdit(entry: StrokeEntry) {
        if (entry instanceof Silhouette) {
            entry.update();
            this.controls.select(this.selected, true);
        }
    }
}
