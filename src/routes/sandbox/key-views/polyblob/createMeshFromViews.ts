import { vec3, type Vec3 } from "wgpu-matrix";
import { sampleClosedBspline } from "./sampleClosedBspline";
import { lerp, REV } from "#lib/math.ts";

const N_MESH_HEIGHT_SEGMENTS = 32;
const N_RING_SEGMENTS = 32;

export type MeshStrip = {
    vertices: Float32Array,
    normals: Float32Array,
};

export type ReferenceViewCurve = {
    frontZ: number,
    sideZ: number,
    pivotX: number,
    pivotY: number,
    radiusX: number,
    radiusY: number,
};


export const findLoftSections = (
    negXPoints: readonly Vec3[],
    negYPoints: readonly Vec3[],
): ReferenceViewCurve[] => {
    if (negXPoints.length < 4 || negYPoints.length < 4) return [];


    const sideSamples = sampleClosedBspline(negXPoints);
    const frontSamples = sampleClosedBspline(negYPoints);

    const sideBounds = findZBounds(sideSamples);
    const frontBounds = findZBounds(frontSamples);
    if (sideBounds.bottomZ >= sideBounds.topZ || frontBounds.bottomZ >= frontBounds.topZ) return [];


    const sections: ReferenceViewCurve[] = [];
    for (let ringIndex = 0; ringIndex <= N_MESH_HEIGHT_SEGMENTS; ringIndex++) {
        const zFac = ringIndex / N_MESH_HEIGHT_SEGMENTS;
        const frontZ = lerp(frontBounds.bottomZ, frontBounds.topZ, zFac);
        const sideZ = lerp(sideBounds.bottomZ, sideBounds.topZ, zFac);

        const [frontLeftX, frontRightX] = widthAtZ(frontSamples, frontZ);
        const [sideLeftX, sideRightX] = widthAtZ(sideSamples, sideZ);

        sections.push({
            frontZ,
            sideZ,
            pivotX: -(frontLeftX + frontRightX) / 2,
            pivotY: (sideLeftX + sideRightX) / 2,
            radiusX: (frontRightX - frontLeftX) / 2,
            radiusY: (sideRightX - sideLeftX) / 2,
        });
    }

    return sections;
};


export const createBasisMeshesFromReferenceViews = (
    sections: readonly ReferenceViewCurve[],
    sideViewFac: number,
): MeshStrip[] => {
    const ringVerts = createRingVerts(sections, sideViewFac);
    const vertexStrips = createTriangleStripVerts(ringVerts);
    const normalStrips = createTriangleStripVerts(createRingNormals(ringVerts));

    return vertexStrips.map((vertices, index) => ({
        vertices,
        normals: normalStrips[index],
    }));
};


const findZBounds = (samples: readonly Vec3[]) => {
    let bottomZ = Infinity;
    let topZ = -Infinity;
    for (const [, sampleZ] of samples) {
        bottomZ = Math.min(bottomZ, sampleZ);
        topZ = Math.max(topZ, sampleZ);
    }

    return { bottomZ, topZ };
};


const createRingVerts = (sections: readonly ReferenceViewCurve[], sideViewFac: number) => {
    const ringVerts: Float32Array[] = [];

    for (const { frontZ, sideZ, pivotX, pivotY, radiusX, radiusY } of sections) {
        const z = lerp(frontZ, sideZ, sideViewFac);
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


export const widthAtZ = (samples: readonly (Vec3 | [number, number])[], z: number) => {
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


export const createTriangleStripVerts = (ringVerts: Float32Array[], componentsPerSample = 3) => {
    const triangleStripVerts: Float32Array[] = [];
    for (let nRingVerts = 1; nRingVerts < ringVerts.length; nRingVerts++) {
        const lower = ringVerts[nRingVerts - 1];
        const upper = ringVerts[nRingVerts];
        const strip = new Float32Array(lower.length + upper.length);

        for (let offset = 0; offset < lower.length; offset += componentsPerSample) {
            strip.set(lower.subarray(offset, offset + componentsPerSample), offset * 2);
            strip.set(upper.subarray(offset, offset + componentsPerSample), offset * 2 + componentsPerSample);
        }

        triangleStripVerts.push(strip);
    }
    return triangleStripVerts;
};


const createRingNormals = (rings: Float32Array[]) => {
    const ringTangent = vec3.create();
    const verticalTangent = vec3.create();
    const normal = vec3.create();

    return rings.map((ringVerts, ringIndex) => {
        const lower = rings[Math.max(0, ringIndex - 1)];
        const upper = rings[Math.min(rings.length - 1, ringIndex + 1)];
        const normals = new Float32Array(ringVerts.length);

        for (let point = 0; point < N_RING_SEGMENTS; point++) {
            const previous = (point + N_RING_SEGMENTS - 1) % N_RING_SEGMENTS * 3;
            const next = (point + 1) % N_RING_SEGMENTS * 3;
            const offset = point * 3;

            vec3.subtract(
                ringVerts.subarray(next, next + 3),
                ringVerts.subarray(previous, previous + 3),
                ringTangent,
            );
            vec3.subtract(
                upper.subarray(offset, offset + 3),
                lower.subarray(offset, offset + 3),
                verticalTangent,
            );
            vec3.cross(ringTangent, verticalTangent, normal);

            const length = Math.hypot(...normal);
            if (length > 0) {
                vec3.scale(normal, 1 / length, normal);
            } else {
                // this ring is likely at a pole
                vec3.set(0, 0, ringIndex === 0 ? -1 : 1, normal);
            }

            normals.set(normal, offset);
        }

        normals.copyWithin(N_RING_SEGMENTS * 3, 0, 3);
        return normals;
    });
};
