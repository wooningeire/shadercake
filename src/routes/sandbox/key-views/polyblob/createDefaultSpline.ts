import { Cubic } from "#lib/vector-brush/Cubic.ts";
import { BrushPoint } from "#lib/vector-brush/StrokeDraw.ts";
import { Silhouette } from "./Silhouette.svelte";


export const defaultSplinePoints = [
    // top
    [0.5, 0.75], [0.4, 0.8], [-0.4, 0.8],
    // top left
    [-0.5, 0.75], [-0.6, 0.7], [-0.7, 0.6],
    // left
    [-0.75, 0.5], [-0.8, 0.4], [-0.8, -0.4],
    // bottom left
    [-0.75, -0.5], [-0.7, -0.6], [-0.6, -0.7],
    // bottom
    [-0.5, -0.75], [-0.4, -0.8], [0.4, -0.8],
    // bottom right
    [0.5, -0.75], [0.6, -0.7], [0.7, -0.6],
    // right
    [0.75, -0.5], [0.8, -0.4], [0.8, 0.4],
    // top right
    [0.75, 0.5], [0.7, 0.6], [0.6, 0.7],
] as const;


export const createDefaultSpline = () => {
    const curves: Cubic[] = [];
    
    const firstKnot = new BrushPoint(defaultSplinePoints[0][0], defaultSplinePoints[0][1]);
    let prevEndKnot = firstKnot;

    for (let i = 0; i < defaultSplinePoints.length; i += 3) {
        const endIndex = (i + 3) % defaultSplinePoints.length;

        const endKnot = endIndex === 0
            ? firstKnot
            : new BrushPoint(defaultSplinePoints[endIndex][0], defaultSplinePoints[endIndex][1]);

        curves.push(new Cubic(
            prevEndKnot,
            new BrushPoint(defaultSplinePoints[i + 1][0], defaultSplinePoints[i + 1][1]),
            new BrushPoint(defaultSplinePoints[i + 2][0], defaultSplinePoints[i + 2][1]),
            endKnot,
        ));

        prevEndKnot = endKnot;
    }

    return new Silhouette(curves);
};
