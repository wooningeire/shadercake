import { BrushBspline } from "#lib/vector-brush/BrushBspline.ts";
import { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import type { Polyblob } from "../polyblob/Polyblob.svelte";
import type { Silhouette } from "../polyblob/Silhouette.svelte";
import type { SketchProjection } from "./sketchOutline";


export class ProjectedSilhouette extends StrokeEntry<"bspline"> {
    constructor(
        readonly owner: Polyblob,
        readonly outline: Silhouette,
        readonly projection: SketchProjection,
    ) {
        // coords in screen space
        super("bspline", new BrushBspline(1, projection.closedCurves(outline.curves)));
    }

    update() {
        this.outline.curves = this.projection.inverse().closedCurves(this.data.curves);
    }
}
