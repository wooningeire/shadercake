import { vec3, type Vec3 } from "wgpu-matrix";
import { orbitOrientation } from "../camera/CameraOrbit.svelte";
import type { OrthoView } from "./Polyblob.svelte";

const STROKE_HALF_WIDTH = 0.012;
const N_COMPONENTS_PER_VERT = 3;
const N_COMPONENTS_PER_VERT_PAIR = 2 * N_COMPONENTS_PER_VERT;


export const createBsplineTriangleStrip = (samples: readonly Vec3[], orthoView: OrthoView) => {
    if (samples.length < 4) {
        return new Float32Array(0);
    }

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
