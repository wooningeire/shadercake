import type { Vec3 } from "wgpu-matrix";
import type { Camera } from "../camera/Camera.svelte";
import { clamp, lerp } from "#lib/math.ts";


const CONTROL_POINT_SPACING = 6;
const N_MAX_CONTROL_POINTS = 256;
const N_MIN_CONTROL_POINTS = 4;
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


export const resampleControlPoints = (
    outline: readonly SketchPoint[],
    canvas: HTMLCanvasElement,
    camera: Camera,
): Vec3[] => {
    const arcLengthsToPoint = [0];
    let areaDouble = 0;

    for (const [index, start] of outline.entries()) {
        const end = outline[(index + 1) % outline.length];
        const length = Math.hypot(end.x - start.x, end.y - start.y);
        arcLengthsToPoint.push(arcLengthsToPoint[index] + length);
        areaDouble += start.x * end.y - end.x * start.y;
    }

    if (Math.abs(areaDouble) < 2 * MIN_OUTLINE_AREA) {
        return [];
    }

    const perimeter = arcLengthsToPoint[outline.length];
    const nControlPoints = clamp(Math.ceil(perimeter / CONTROL_POINT_SPACING), N_MIN_CONTROL_POINTS, N_MAX_CONTROL_POINTS);

    const cameraHeight = camera.orthoHeightY;
    const cameraWidth = cameraHeight * camera.aspect;
    const viewMatrix = camera.viewMat;

    const controlPoints: Vec3[] = [];

    let nSegment = 0;
    for (let nControlPoint = 0; nControlPoint < nControlPoints; nControlPoint++) {
        const distance = perimeter * nControlPoint / nControlPoints;
        while (arcLengthsToPoint[nSegment + 1] <= distance) {
            nSegment++;
        }

        const segmentStart = outline[nSegment];
        const segmentEnd = outline[(nSegment + 1) % outline.length];

        const startDistance = arcLengthsToPoint[nSegment];
        const segmentLength = arcLengthsToPoint[nSegment + 1] - startDistance;

        const segmentFac = (distance - startDistance) / segmentLength;

        const x = lerp(segmentStart.x, segmentEnd.x, segmentFac);
        const y = lerp(segmentStart.y, segmentEnd.y, segmentFac);
        
        // TODO replace with a matrix product
        controlPoints.push(new Float32Array([
            (x / canvas.width - 0.5) * cameraWidth - viewMatrix[12],
            (0.5 - y / canvas.height) * cameraHeight - viewMatrix[13],
            0,
        ]));
    }

    return controlPoints;
};
