import type { Vec3 } from "wgpu-matrix";
import { BrushBspline } from "../../vector-brush/BrushBspline";
import { BrushPoint, BrushStrokeData } from "../../vector-brush/StrokeDraw";
import { StrokeEntry } from "../../vector-brush/StrokeEntry";
import { StrokeEdit } from "../../vector-brush/StrokeEdit";
import { StrokeHitTester } from "../../vector-brush/StrokeHitTester";
import { hasOutlineArea, type SketchPoint, type SketchProjection } from "../viewport/sketchOutline";


const samplesPerCurve = 32;

export class Silhouette {
    samples = $state.raw<Vec3[]>([]);

    private constructor(
        readonly entry: StrokeEntry<"bspline">,
        private projection: SketchProjection,
    ) {
        this.update();
    }

    static fit(points: readonly SketchPoint[], projection: SketchProjection) {
        if (!hasOutlineArea(points)) {
            return null;
        }

        const first = new BrushPoint(points[0].x, points[0].y);
        const stroke = new BrushStrokeData(1, first);

        for (let i = 1; i < points.length; i++) {
            const point = points[i];
            if (i === points.length - 1 && point.x === first.x && point.y === first.y) {
                break;
            }

            stroke.points.push(new BrushPoint(point.x, point.y));
        }

        stroke.points.push(first);
        const entry = new StrokeEntry("bspline", new BrushBspline(stroke));

        return new Silhouette(entry, projection);
    }


    project(projection: SketchProjection) {
        if (this.projection === projection) {
            return;
        }

        for (const curve of this.entry.data.curves) {
            projection.reproject(curve.start, this.projection);
            projection.reproject(curve.startTan, this.projection);
            projection.reproject(curve.endTan, this.projection);
        }

        this.projection = projection;
    }

    update() {
        const samples: Vec3[] = [];

        for (const curve of this.entry.data.curves) {
            for (let i = 0; i < samplesPerCurve; i++) {
                samples.push(this.projection.sample(curve.sample(i / samplesPerCurve)));
            }
        }

        this.samples = samples;
    }


    beginEdit(pointer: SketchPoint, insert: boolean) {
        const tester = new StrokeHitTester(new BrushPoint(pointer.x, pointer.y));
        const hit = tester.hit(this.entry, insert);
        if (hit === null) {
            return null;
        }

        const edit = new StrokeEdit(hit);
        if (edit.changed) {
            this.update();
        }

        return new SilhouetteEdit(this, edit);
    }
}


export class SilhouetteEdit {
    constructor(
        readonly silhouette: Silhouette,
        private readonly edit: StrokeEdit,
    ) {}

    move(pointer: SketchPoint) {
        if (this.edit.move(new BrushPoint(pointer.x, pointer.y))) {
            this.silhouette.update();
        }
    }

    cancel() {
        this.edit.cancel();
        this.silhouette.update();
    }
}
