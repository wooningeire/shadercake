import type { Vec3 } from "wgpu-matrix";
import type { Camera } from "../camera/Camera.svelte";
import { BrushPoint } from "#lib/vector-brush/StrokeDraw.ts";
import { Cubic } from "#lib/vector-brush/Cubic.ts";


const MIN_OUTLINE_AREA = 16;
const PREVIEW_HALF_WIDTH_PX = 1;

export const createSketchPreviewStrip = (points: readonly BrushPoint[], canvas: HTMLCanvasElement) => {
    const sketchOverlayVerts = new Float32Array(points.length * 6);

    const clipScaleX = 2 / canvas.width;
    const clipScaleY = -2 / canvas.height;

    for (const [index, point] of points.entries()) {
        const previous = points[Math.max(0, index - 1)];
        const next = points[Math.min(points.length - 1, index + 1)];

        const tangentX = next.x - previous.x;
        const tangentY = next.y - previous.y;

        const normalScale = PREVIEW_HALF_WIDTH_PX / (Math.hypot(tangentX, tangentY) || 1);
        const offsetX = -tangentY * normalScale * clipScaleX;
        const offsetY = tangentX * normalScale * clipScaleY;

        const clipX = point.x * clipScaleX - 1;
        const clipY = point.y * clipScaleY + 1;

        sketchOverlayVerts.set([
            clipX + offsetX, clipY + offsetY, 0,
            clipX - offsetX, clipY - offsetY, 0,
        ], index * 6);
    }

    return sketchOverlayVerts;
};


export const hasOutlineArea = (outline: readonly BrushPoint[]) => {
    let areaDouble = 0;
    for (const [index, start] of outline.entries()) {
        const end = outline[(index + 1) % outline.length];
        areaDouble += start.x * end.y - end.x * start.y;
    }

    return Math.abs(areaDouble) >= 2 * MIN_OUTLINE_AREA;
};


export class SketchProjection {
    constructor(
        readonly scale: number,
        readonly originX: number,
        readonly originY: number,
    ) {}

    static fromCamera(camera: Camera) {
        const scale = camera.screenDims.height() / camera.orthoHeightY;

        return new SketchProjection(
            scale,
            camera.screenDims.width() / 2 + camera.viewMat[12] * scale,
            camera.screenDims.height() / 2 - camera.viewMat[13] * scale,
        );
    }

    sample(point: BrushPoint): Vec3 {
        // TODO replace with a matrix product
        return new Float32Array([
            (point.x - this.originX) / this.scale,
            (this.originY - point.y) / this.scale,
            0,
        ]);
    }

    inverse() {
        return new SketchProjection(1 / this.scale, -this.originX / this.scale, this.originY / this.scale);
    }

    point(x: number, y: number) {
        return new BrushPoint(this.originX + x * this.scale, this.originY - y * this.scale);
    }

    closedCurves(curves: readonly Cubic[]) {
        const projected: Cubic[] = [];
        const first = this.point(curves[0].start.x, curves[0].start.y);
        let start = first;

        for (const [index, curve] of curves.entries()) {
            let end = first;
            if (index < curves.length - 1) {
                end = this.point(curve.end.x, curve.end.y);
            }

            projected.push(new Cubic(
                start,
                this.point(curve.startTan.x, curve.startTan.y),
                this.point(curve.endTan.x, curve.endTan.y),
                end,
            ));

            start = end;
        }

        return projected;
    }
}
