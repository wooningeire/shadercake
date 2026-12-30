import { vec3, type Vec3 } from "wgpu-matrix";
import { lerp, mod, REV } from "#lib/math.ts";
import { orthoViews, type Bspline, type OrthoView } from "./Polyblob.svelte";
import { createTriangleStripVerts, type MeshStrip } from "./createMeshFromViews";
import {
    N_RING_SAMPLES,
    sampleSketch as resampleSketch,
    type SampledSketch,
} from "./resampleCurveDrawing";

export const SKETCH_VIEWS: OrthoView[] = [
    orthoViews.facingNegX,
    orthoViews.facingNegY,
    orthoViews.facingNegZ,
];

const N_CUBE_FACE_SEGMENTS = 16;
const TANGENT_STEP = 0.001;
const N_COMPONENTS_PER_SAMPLE = 9;


// idea: use a cubosphere as the base mesh and deform it toward these basis meshes depending on the viewing angle
// for orthogonal view, we can use max(0, -dot(view, normal)) as a blend factor
export type MeshesByAxis = readonly [
    meshX: Float32Array[],
    meshY: Float32Array[],
    meshZ: Float32Array[],
];


export const createMeshesByAxis = (drawingsByView: ReadonlyMap<OrthoView, Bspline>): MeshesByAxis | null => {
    const negXPoints = drawingsByView.get(orthoViews.facingNegX)?.points ?? null;
    const negYPoints = drawingsByView.get(orthoViews.facingNegY)?.points ?? null;
    const negZPoints = drawingsByView.get(orthoViews.facingNegZ)?.points ?? null;

    const sampledSketches = [
        resampleSketch(negXPoints, orthoViews.facingNegX),
        resampleSketch(negYPoints, orthoViews.facingNegY),
        resampleSketch(negZPoints, orthoViews.facingNegZ),
    ];


    const center = vec3.create();
    // TODO make these not vectors, associate them explicitly with the axes they represent
    const halfLengths = vec3.create();
    const projectionCounts = [0, 0, 0];
    let sketchCount = 0;

    for (const [depthAxis, sampledSketch] of sampledSketches.entries()) {
        if (!sampledSketch) continue;

        sketchCount++;

        // TODO avoid for loop
        for (let axis = 0; axis < 3; axis++) {
            if (axis === depthAxis) continue;

            center[axis] += sampledSketch.center[axis];
            halfLengths[axis] += Math.abs(sampledSketch.right[axis]) * sampledSketch.halfWidth
                + Math.abs(sampledSketch.up[axis]) * sampledSketch.halfHeight;
            projectionCounts[axis]++;
        }
    }


    if (sketchCount < 2) return null;

    for (let axis = 0; axis < 3; axis++) {
        center[axis] /= projectionCounts[axis];
        halfLengths[axis] /= projectionCounts[axis];
    }

    return [
        sampleMeshForAxis(center, halfLengths, 0, sampledSketches[0]),
        sampleMeshForAxis(center, halfLengths, 1, sampledSketches[1]),
        sampleMeshForAxis(center, halfLengths, 2, sampledSketches[2]),
    ];
};


const sampleMeshForAxis = (
    center: Vec3,
    halfExtents: Vec3,
    depthAxis: number,
    sampledSketch: SampledSketch | undefined,
): Float32Array[] => {
    const positionAt = (cubePoint: Vec3): Vec3 => {
        const direction = vec3.normalize(cubePoint);
        if (!sampledSketch) {
            return vec3.add(center, vec3.mul(direction, halfExtents));
        }

        const u = vec3.dot(direction, sampledSketch.right);
        const v = vec3.dot(direction, sampledSketch.up);
        const radialIndex = mod(Math.atan2(v, u), REV) * N_RING_SAMPLES / REV;
        const lowerSampleIndex = Math.floor(radialIndex);

        const radius = lerp(
            sampledSketch.radii[lowerSampleIndex % N_RING_SAMPLES],
            sampledSketch.radii[(lowerSampleIndex + 1) % N_RING_SAMPLES],
            radialIndex - lowerSampleIndex,
        );

        const position = vec3.addScaled(sampledSketch.center, direction, radius);
        position[depthAxis] = center[depthAxis] + direction[depthAxis] * halfExtents[depthAxis];
        return position;
    };


    const strips: Float32Array[] = [];

    for (let faceAxis = 0; faceAxis < 3; faceAxis++) {
        strips.push(...sampleFaceStrips(faceAxis, 1, positionAt));
        strips.push(...sampleFaceStrips(faceAxis, -1, positionAt));
    }

    return strips;
};


/**
 * creates the triangle strips needed to represent the cubosphere
 * @param faceAxis 
 * @param faceSign 
 * @param positionAt 
 * @returns 
 */
const sampleFaceStrips = (
    faceAxis: number,
    faceSign: number,
    positionAt: (cubePoint: Vec3) => Vec3,
): Float32Array[] => {
    const horizontalAxis = (faceAxis + 1) % 3;
    const verticalAxis = (faceAxis + 2) % 3;

    const cubePoint = vec3.create();
    const faceRows: Float32Array[] = [];
    cubePoint[faceAxis] = faceSign;


    for (let row = 0; row <= N_CUBE_FACE_SEGMENTS; row++) {
        const rowSamples = new Float32Array((N_CUBE_FACE_SEGMENTS + 1) * N_COMPONENTS_PER_SAMPLE);
        const rowCoordinate = 2 * row / N_CUBE_FACE_SEGMENTS - 1;

        for (let column = 0; column <= N_CUBE_FACE_SEGMENTS; column++) {
            const sampleOffset = column * N_COMPONENTS_PER_SAMPLE;
            const columnCoordinate = faceSign * (2 * column / N_CUBE_FACE_SEGMENTS - 1);
            cubePoint[horizontalAxis] = columnCoordinate;
            cubePoint[verticalAxis] = rowCoordinate;

            const position = positionAt(cubePoint);
            cubePoint[horizontalAxis] += faceSign * TANGENT_STEP;
            const tangentU = vec3.subtract(positionAt(cubePoint), position);

            cubePoint[horizontalAxis] = columnCoordinate;
            cubePoint[verticalAxis] += TANGENT_STEP;
            const tangentV = vec3.subtract(positionAt(cubePoint), position);

            rowSamples.set(position, sampleOffset);
            rowSamples.set(tangentU, sampleOffset + 3);
            rowSamples.set(tangentV, sampleOffset + 6);
        }

        faceRows.push(rowSamples);
    }

    return createTriangleStripVerts(faceRows, N_COMPONENTS_PER_SAMPLE);
};


export const createMeshBlend = (
    [meshX, meshY, meshZ]: MeshesByAxis,
    cameraForward: Vec3,
): MeshStrip[] => {
    const [weightX, weightY, weightZ] = vec3.normalize(cameraForward).map(component => component ** 2);
    const strips: MeshStrip[] = [];


    for (const [stripIndex, samplesX] of meshX.entries()) {
        const samplesY = meshY[stripIndex];
        const samplesZ = meshZ[stripIndex];
        const blendedSamples = new Float32Array(samplesX.length);

        for (let index = 0; index < blendedSamples.length; index++) {
            blendedSamples[index] = weightX * samplesX[index]
                + weightY * samplesY[index]
                + weightZ * samplesZ[index];
        }

        strips.push(createMeshStrip(blendedSamples));
    }

    return strips;
};


const createMeshStrip = (samples: Float32Array): MeshStrip => {
    const vertexCount = samples.length / N_COMPONENTS_PER_SAMPLE;
    const vertices = new Float32Array(vertexCount * 3);
    const normals = new Float32Array(vertices.length);

    for (let vertexIndex = 0; vertexIndex < vertexCount; vertexIndex++) {
        const sampleOffset = vertexIndex * N_COMPONENTS_PER_SAMPLE;
        const vertexOffset = vertexIndex * 3;
        const position = samples.subarray(sampleOffset, sampleOffset + 3);
        vertices.set(position, vertexOffset);

        const tangentU = samples.subarray(sampleOffset + 3, sampleOffset + 6);
        const tangentV = samples.subarray(sampleOffset + 6, sampleOffset + 9);
        const normal = vec3.normalize(vec3.cross(tangentU, tangentV));
        normals.set(normal, vertexOffset);
    }

    return { vertices, normals };
};
