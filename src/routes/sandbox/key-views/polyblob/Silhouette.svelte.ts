import type { Vec3 } from "wgpu-matrix";
import { BrushBspline } from "#lib/vector-brush/BrushBspline.ts";
import type { Cubic } from "#lib/vector-brush/Cubic.ts";
import type { BrushStrokeData } from "#lib/vector-brush/StrokeDraw.ts";
import { hasOutlineArea, type SketchProjection } from "../viewport/sketchOutline";


const samplesPerCurve = 32;

export class Silhouette {
    curves = $state.raw<Cubic[]>()!;

    private constructor(curves: Cubic[]) {
        this.curves = curves;
    }

    static fit(stroke: BrushStrokeData, projection: SketchProjection) {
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
        const spline = new BrushBspline(stroke);

        return new Silhouette(projection.inverse().closedCurves(spline.curves));
    }


    readonly samples = $derived.by(() => {
        const samples: Vec3[] = [];

        for (const curve of this.curves) {
            for (let i = 0; i < samplesPerCurve; i++) {
                const point = curve.sample(i / samplesPerCurve);
                samples.push(new Float32Array([point.x, point.y, 0]));
            }
        }

        return samples;
    });
}
