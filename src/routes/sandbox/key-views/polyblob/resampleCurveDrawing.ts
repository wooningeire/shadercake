import { vec3, type Vec3 } from "wgpu-matrix";
import { orbitOrientation } from "../camera/CameraOrbit.svelte";
import { REV } from "#lib/math.ts";
import type { OrthoView } from "./Polyblob.svelte";
import { widthAtZ } from "./createMeshFromViews";
import { sampleClosedBspline } from "./sampleClosedBspline";

export const N_RING_SAMPLES = 128;

export type SketchControlPoints = Vec3[] | null;
export type SampledSketch = {
    right: Vec3,
    up: Vec3,
    center: Vec3,
    halfWidth: number,
    halfHeight: number,
    radii: number[],
};


export const sampleSketch = (
    controlPoints: SketchControlPoints,
    view: OrthoView,
): SampledSketch | undefined => {
    if (!controlPoints || controlPoints.length < 4) return;

    const samples = sampleClosedBspline(controlPoints);

    let minU = Infinity;
    let minV = Infinity;
    let maxU = -Infinity;
    let maxV = -Infinity;

    for (const [u, v] of samples) {
        minU = Math.min(minU, u);
        minV = Math.min(minV, v);
        maxU = Math.max(maxU, u);
        maxV = Math.max(maxV, v);
    }


    const halfWidth = (maxU - minU) / 2;
    const halfHeight = (maxV - minV) / 2;
    if (halfWidth <= 0 || halfHeight <= 0) return;

    const centerU = (minU + maxU) / 2;
    const centerV = (minV + maxV) / 2;
    const radii = sampleRadii(samples, centerU, centerV, halfWidth, halfHeight);


    const orientation = orbitOrientation(view.lat, view.long);
    const right = orientation.slice(0, 3).map(Math.round);
    const up = orientation.slice(4, 7).map(Math.round);
    const center = vec3.add(vec3.scale(right, centerU), vec3.scale(up, centerV));

    return {
        right,
        up,
        center,
        halfWidth,
        halfHeight,
        radii,
    };
};


const sampleRadii = (
    samples: Vec3[],
    centerU: number,
    centerV: number,
    halfWidth: number,
    halfHeight: number,
): number[] => {
    const radii: number[] = [];
    const rotatedSamples = samples.map((): [number, number] => [0, 0]);


    for (let angleIndex = 0; angleIndex < N_RING_SAMPLES; angleIndex++) {
        const angle = REV * angleIndex / N_RING_SAMPLES;
        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);

        for (const [sampleIndex, [u, v]] of samples.entries()) {
            const centeredU = u - centerU;
            const centeredV = v - centerV;

            rotatedSamples[sampleIndex][0] = cosine * centeredU + sine * centeredV;
            rotatedSamples[sampleIndex][1] = cosine * centeredV - sine * centeredU;
        }

        const [, radius] = widthAtZ(rotatedSamples, 0);
        if (radius > 0) {
            radii.push(radius);
        } else {
            const ellipseRadius = 1 / Math.hypot(cosine / halfWidth, sine / halfHeight);
            radii.push(ellipseRadius);
        }
    }

    return radii;
};
