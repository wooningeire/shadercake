import type { Vec3 } from "wgpu-matrix";
import { BrushBspline } from "#lib/vector-brush/BrushBspline.ts";
import type { BrushStrokeData } from "#lib/vector-brush/StrokeDraw.ts";
import { StrokeEntry } from "#lib/vector-brush/StrokeEntry.ts";
import { hasOutlineArea, type SketchProjection } from "../viewport/sketchOutline";
import type { Polyblob } from "./Polyblob.svelte";


const samplesPerCurve = 32;

export class Silhouette extends StrokeEntry<"bspline"> {
    samples = $state.raw<Vec3[]>([]);

    private constructor(
        readonly owner: Polyblob,
        stroke: BrushStrokeData,
        private projection: SketchProjection,
    ) {
        super("bspline", new BrushBspline(stroke));
        this.update();
    }

    static fit(owner: Polyblob, stroke: BrushStrokeData, projection: SketchProjection) {
        const {points} = stroke;
        if (!hasOutlineArea(points)) {
            return null;
        }

        const first = points[0];
        const last = points[points.length - 1];

        if (last.x === first.x && last.y === first.y) {
            points.pop();
        }

        points.push(first);
        return new Silhouette(owner, stroke, projection);
    }


    project(projection: SketchProjection) {
        if (this.projection === projection) {
            return;
        }

        for (const curve of this.data.curves) {
            projection.reproject(curve.start, this.projection);
            projection.reproject(curve.startTan, this.projection);
            projection.reproject(curve.endTan, this.projection);
        }

        this.projection = projection;
    }

    update() {
        const samples: Vec3[] = [];

        for (const curve of this.data.curves) {
            for (let i = 0; i < samplesPerCurve; i++) {
                samples.push(this.projection.sample(curve.sample(i / samplesPerCurve)));
            }
        }

        this.samples = samples;
    }
}
