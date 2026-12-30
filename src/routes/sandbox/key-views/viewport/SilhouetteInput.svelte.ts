import { StrokeInput } from "#lib/vector-brush/StrokeInput.svelte.ts";
import { BrushStrokeData, type BrushPoint } from "#lib/vector-brush/StrokeDraw.ts";
import type { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import { store } from "../Store.svelte";
import { SKETCH_VIEWS } from "../polyblob/meshesByAxis";
import type { OrthoView, Polyblob } from "../polyblob/Polyblob.svelte";
import { Silhouette } from "../polyblob/Silhouette.svelte";
import { createSketchPreviewStrip } from "./sketchOutline";
import { isProjectedOutline, ProjectedBspline, ProjectedSilhouette } from "./ProjectedOutline";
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
    sketchPreviewStrip = $state.raw<Float32Array | null>(null);

    constructor(
        canvas: HTMLCanvasElement,
        private readonly state: OrbitCanvasState,
        private readonly polyblobs: ReadonlyMap<string, Polyblob>,
    ) {
        super(canvas);
    }

    cancelStaleEdit() {
        const selected = this.selected;
        const entry = this.edit?.entry ?? null;
        if (!isProjectedOutline(entry)) {
            return;
        }

        if (entry.outline !== selected?.outline || entry.projection !== selected.projection) {
            this.cancel();
        }
    }

    private outline(owner: Polyblob | null) {
        const view = this.state.currentOrthoView;
        if (!view || !owner) {
            return null;
        }

        const outline = owner.views.get(view);
        if (!outline) {
            return null;
        }

        if (outline instanceof Silhouette) {
            return new ProjectedSilhouette(owner, outline, this.state.projection);
        }

        return new ProjectedBspline(owner, outline, this.state.projection);
    }

    private readonly selection = $derived(this.outline(store.selectedPolyblob));

    get selected() {
        return this.selection;
    }

    protected readonly entries = $derived.by(() => {
        const entries: StrokeEntry[] = [];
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
        if (isProjectedOutline(entry)) {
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

        this.sketchPreviewStrip = createSketchPreviewStrip(stroke.points, this.canvas);
    }

    protected finishStroke(stroke: Outline, point: BrushPoint | null) {
        this.sketchPreviewStrip = null;
        if (!point || stroke.owner !== store.selectedPolyblob || stroke.view !== this.state.currentOrthoView) {
            return;
        }

        stroke.append(point);
        const outline = Silhouette.fit(stroke, this.state.projection);

        if (outline !== null) {
            stroke.owner.views.set(stroke.view, outline);
        }
    }

    protected drawEdit(entry: StrokeEntry) {
        if (isProjectedOutline(entry)) {
            entry.update();
        }
    }
}
