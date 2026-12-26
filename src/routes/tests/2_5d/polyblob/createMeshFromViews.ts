import type { Vec3 } from "wgpu-matrix";
import { sampleClosedBspline } from "./sampleClosedBspline";
import { lerp, REV } from "../math";

const N_MESH_HEIGHT_SEGMENTS = 32;
const N_RING_SEGMENTS = 32;


export const createMeshFromViews = (
    negXPoints: readonly Vec3[],
    negYPoints: readonly Vec3[],
) => {
    if (negXPoints.length < 4 || negYPoints.length < 4) return [];


    const sideSamples = sampleClosedBspline(negXPoints);
    const frontSamples = sampleClosedBspline(negYPoints);

    const zBounds = findZBounds(sideSamples, frontSamples);
    if (zBounds.bottomZ >= zBounds.topZ) return [];

    const ringVerts = createRingVerts(sideSamples, frontSamples, zBounds);
    return createTriangleStripVerts(ringVerts);
};


const findZBounds = (sideSamples: Vec3[], frontSamples: Vec3[]) => {
    // assume working on the XZ plane

    let sideMinZ = Infinity;
    let sideMaxZ = -Infinity;
    for (const [, sampleZ,] of sideSamples) {
        sideMinZ = Math.min(sideMinZ, sampleZ);
        sideMaxZ = Math.max(sideMaxZ, sampleZ);
    }

    let frontMinZ = Infinity;
    let frontMaxZ = -Infinity;
    for (const [, sampleZ,] of frontSamples) {
        frontMinZ = Math.min(frontMinZ, sampleZ);
        frontMaxZ = Math.max(frontMaxZ, sampleZ);
    }

    const bottomZ = Math.max(sideMinZ, frontMinZ);
    const topZ = Math.min(sideMaxZ, sideMaxZ);

    return {
        bottomZ,
        topZ,
    };
};


const createRingVerts = (sideSamples: Vec3[], frontSamples: Vec3[], zBounds: ReturnType<typeof findZBounds>) => {
    const ringVerts: Float32Array<ArrayBuffer>[] = [];

    for (let nRing = 0; nRing <= N_MESH_HEIGHT_SEGMENTS; nRing++) {
        let fac = nRing / N_MESH_HEIGHT_SEGMENTS;
        const z = lerp(zBounds.bottomZ, zBounds.topZ, fac);


        const [frontLeftX, frontRightX] = widthAtZ(frontSamples, z);
        const [sideLeftX, sideRightX] = widthAtZ(sideSamples, z);


        // referring to world x and y here
        const pivotX = -(frontLeftX + frontRightX) / 2;
        const pivotY = (sideLeftX + sideRightX) / 2;
        const radiusX = (frontRightX - frontLeftX) / 2;
        const radiusY = (sideRightX - sideLeftX) / 2;


        const currentRingVerts = new Float32Array((N_RING_SEGMENTS + 1) * 3);
        for (let nRingVert = 0; nRingVert <= N_RING_SEGMENTS; nRingVert++) {
            let nAngles = nRingVert === N_RING_SEGMENTS
                ? 0
                : nRingVert;

            const angle = REV * nAngles / N_RING_SEGMENTS;

            currentRingVerts.set([
                pivotX + radiusX * Math.cos(angle),
                pivotY + radiusY * Math.sin(angle),
                z,
            ], nRingVert * 3);
        }

        ringVerts.push(currentRingVerts);
    }

    return ringVerts;
};


const widthAtZ = (samples: readonly Vec3[], z: number) => {
    let minX = Infinity;
    let maxX = -Infinity;

    for (const [index, [segmentStartX, segmentStartZ]] of samples.entries()) {
        const [segmentEndX, segmentEndZ] = samples[(index + 1) % samples.length];

        if (z < Math.min(segmentStartZ, segmentEndZ) || Math.max(segmentStartZ, segmentEndZ) < z) continue;

        if (segmentStartZ === segmentEndZ) {
            minX = Math.min(minX, segmentStartX, segmentEndX);
            maxX = Math.max(maxX, segmentStartX, segmentEndX);
        } else {
            const fac = (z - segmentStartZ) / (segmentEndZ - segmentStartZ);
            const segmentIntersectionX = lerp(segmentStartX, segmentEndX, fac);


            minX = Math.min(minX, segmentIntersectionX);
            maxX = Math.max(maxX, segmentIntersectionX);
        }
    }

    return [minX, maxX];
};


const createTriangleStripVerts = (ringVerts: ReturnType<typeof createRingVerts>) => {
    const triangleStripVerts: Float32Array<ArrayBuffer>[] = [];
    for (let nRingVerts = 1; nRingVerts < ringVerts.length; nRingVerts++) {
        const lower = ringVerts[nRingVerts - 1];
        const upper = ringVerts[nRingVerts];
        const strip = new Float32Array(lower.length + upper.length);

        for (let offset = 0; offset < lower.length; offset += 3) {
            strip.set(lower.subarray(offset, offset + 3), offset * 2);
            strip.set(upper.subarray(offset, offset + 3), offset * 2 + 3);
        }

        triangleStripVerts.push(strip);
    }
    return triangleStripVerts;
}