import type { Vec3 } from "wgpu-matrix";
import type { Camera } from "../camera/Camera.svelte";
import { BrushPoint } from "../../vector-brush/StrokeDraw";


const MIN_OUTLINE_AREA = 16;
const PREVIEW_HALF_WIDTH_PX = 1;

export type SketchPoint = {
    x: number,
    y: number,
};


export const normalizeCanvasPoint = (event: PointerEvent, canvas: HTMLCanvasElement): SketchPoint => {
    const bounds = canvas.getBoundingClientRect();
    return {
        x: (event.clientX - bounds.left) * canvas.width / bounds.width,
        y: (event.clientY - bounds.top) * canvas.height / bounds.height,
    };
};


export const createSketchPreviewStrip = (points: readonly SketchPoint[], canvas: HTMLCanvasElement) => {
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


export const hasOutlineArea = (outline: readonly SketchPoint[]) => {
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

    reproject(point: BrushPoint, previous: SketchProjection) {
        const ratio = this.scale / previous.scale;
        point.x = this.originX + (point.x - previous.originX) * ratio;
        point.y = this.originY + (point.y - previous.originY) * ratio;
    }
}
