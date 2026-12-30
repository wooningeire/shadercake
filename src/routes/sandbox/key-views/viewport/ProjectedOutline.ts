import { BrushBspline } from "#lib/vector-brush/BrushBspline.ts";
import { BrushStrokeData } from "#lib/vector-brush/StrokeDraw.ts";
import { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import type { Bspline, Polyblob } from "../polyblob/Polyblob.svelte";
import type { Silhouette } from "../polyblob/Silhouette.svelte";
import type { SketchProjection } from "./sketchOutline";


export const isProjectedOutline = (entry: StrokeEntry | null) => {
    return entry instanceof ProjectedBspline || entry instanceof ProjectedSilhouette;
};


export class ProjectedBspline extends StrokeEntry<"none"> {
    constructor(
        readonly owner: Polyblob,
        readonly outline: Bspline,
        readonly projection: SketchProjection,
    ) {
        const [x, y] = outline.points[0];
        const data = new BrushStrokeData(1, projection.point(x, y));

        for (let i = 1; i < outline.points.length; i++) {
            const point = outline.points[i];
            data.points.push(projection.point(point[0], point[1]));
        }

        data.points.push(data.points[0]);
        super("none", data);
    }

    update() {
        const points = [];

        for (let i = 0; i < this.data.points.length - 1; i++) {
            points.push(this.projection.sample(this.data.points[i]));
        }

        this.outline.points = points;
    }
}


export class ProjectedSilhouette extends StrokeEntry<"bspline"> {
    constructor(
        readonly owner: Polyblob,
        readonly outline: Silhouette,
        readonly projection: SketchProjection,
    ) {
        super("bspline", new BrushBspline(projection.closedCurves(outline.curves)));
    }

    update() {
        this.outline.curves = this.projection.inverse().closedCurves(this.data.curves);
    }
}
