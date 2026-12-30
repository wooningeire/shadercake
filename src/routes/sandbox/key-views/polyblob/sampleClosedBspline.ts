import { vec3, type Vec3 } from "wgpu-matrix";
import { orbitOrientation } from "../camera/CameraOrbit.svelte";
import type { OrthoView } from "./Polyblob.svelte";

const N_SAMPLES_PER_SEGMENT = 12;
const STROKE_HALF_WIDTH = 0.012;
const N_COMPONENTS_PER_VERT = 3;
const N_COMPONENTS_PER_VERT_PAIR = 2 * N_COMPONENTS_PER_VERT;


export const sampleClosedBspline = (points: readonly Vec3[]) => {
    const samples: Vec3[] = [];

    for (let nSegment = 0; nSegment < points.length; nSegment++) {
        const previousPoint = points[(nSegment + points.length - 1) % points.length];
        const startPoint = points[nSegment];
        const endPoint = points[(nSegment + 1) % points.length];
        const nextPoint = points[(nSegment + 2) % points.length];

        for (let nSampleInSegment = 0; nSampleInSegment < N_SAMPLES_PER_SEGMENT; nSampleInSegment++) {
            const t = nSampleInSegment / N_SAMPLES_PER_SEGMENT;
            const t2 = t * t;
            const t3 = t2 * t;
            const oneT = 1 - t;

            // bezier bernstein coeffs
            const previousWeight = oneT * oneT * oneT;
            const startWeight = 4 - 6 * t2 + 3 * t3;
            const endWeight = 1 + 3 * t + 3 * t2 - 3 * t3;
            
            const sample = vec3.create();
            for (let axis = 0; axis < N_COMPONENTS_PER_VERT; axis++) {
                sample[axis] = (
                    previousWeight * previousPoint[axis]
                    + startWeight * startPoint[axis]
                    + endWeight * endPoint[axis]
                    + t3 * nextPoint[axis]
                ) / 6;
            }

            samples.push(sample);
        }
    }

    return samples;
};


export const createBsplineTriangleStrip = (points: readonly Vec3[], orthoView: OrthoView) => {
    if (points.length < 4) {
        return new Float32Array(0);
    }

    const samples = sampleClosedBspline(points);
    const orientation = orbitOrientation(orthoView.lat, orthoView.long);

    const verts = new Float32Array((samples.length + 1) * N_COMPONENTS_PER_VERT_PAIR);
    const edge = vec3.create();

    for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex++) {
        const [horizontal, vertical, depth] = samples[sampleIndex];

        
        const previousSample = samples[(sampleIndex + samples.length - 1) % samples.length];
        const nextSample = samples[(sampleIndex + 1) % samples.length];
        

        const tangentU = nextSample[0] - previousSample[0];
        const tangentV = nextSample[1] - previousSample[1];

        const normalScale = STROKE_HALF_WIDTH / (Math.hypot(tangentU, tangentV) || 1);
        const normalU = -tangentV * normalScale;
        const normalV = tangentU * normalScale;


        const pairIndexOffset = sampleIndex * N_COMPONENTS_PER_VERT_PAIR;

        vec3.set(horizontal + normalU, vertical + normalV, depth, edge);
        verts.set(vec3.transformMat4(edge, orientation, edge), pairIndexOffset);

        vec3.set(horizontal - normalU, vertical - normalV, depth, edge);
        verts.set(vec3.transformMat4(edge, orientation, edge), pairIndexOffset + N_COMPONENTS_PER_VERT);
    }

    verts.copyWithin(samples.length * N_COMPONENTS_PER_VERT_PAIR, 0, N_COMPONENTS_PER_VERT_PAIR);

    return verts;
};
