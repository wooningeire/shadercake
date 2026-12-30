import { clamp } from "#lib/math.ts";
import { BrushPoint as BrushPoint, BrushStroke, type BrushStrokeData } from "./BrushStroke";

const positionTolerance = 2.5;
const pressureTolerance = 0.5;
const normalizedTolerance = 1;

const distance = (a: BrushPoint, b: BrushPoint) => {
    return Math.hypot(a.x - b.x, a.y - b.y);
};


/**
 * a cubic bezier
 */
class Cubic {
    constructor(
        readonly start: BrushPoint,
        readonly startTan: BrushPoint,
        readonly endTan: BrushPoint,
        readonly end: BrushPoint,
    ) {}

    sample(t: number) {
        const u = 1 - t;

        const startWeight = u * u * u;
        const startTanWeight = 3 * u * u * t;
        const endTanWeight = 3 * u * t * t;
        const endWeight = t * t * t;

        const point = new BrushPoint();
        for (const key of ["x", "y", "pressure"] as const) {
            point[key] = startWeight * this.start[key]
                + startTanWeight * this.startTan[key]
                + endTanWeight * this.endTan[key]
                + endWeight * this.end[key];
        }

        return point;
    }
}


class LeastSquaresSolver {
    private sumStartTanCoeffSq = 0.001;
    private sumStartTanEndTanCoeff = 0;
    private sumEndTanCoeffSq = 0.001;

    private readonly candidateStartTan = new BrushPoint();
    private readonly candidateEndTan = new BrushPoint();

    add(curve: Cubic, point: BrushPoint, t: number) {
        const u = 1 - t;

        const startTanCoeff = 3 * u * u * t;
        const endTanCoeff = 3 * u * t * t;


        for (const key of ["x", "y", "pressure"] as const) {
            const residual = point[key] - (u * curve.start[key] + t * curve.end[key]);

            this.candidateStartTan[key] += startTanCoeff * residual;
            this.candidateEndTan[key] += endTanCoeff * residual;
        }

        this.sumStartTanCoeffSq += startTanCoeff * startTanCoeff;
        this.sumStartTanEndTanCoeff += startTanCoeff * endTanCoeff;
        this.sumEndTanCoeffSq += endTanCoeff * endTanCoeff;
    }

    solve(seedCurve: Cubic) {
        // TODO check this math and write the system being solved
        const determinant = this.sumStartTanCoeffSq * this.sumEndTanCoeffSq
            - this.sumStartTanEndTanCoeff * this.sumStartTanEndTanCoeff;

        for (const key of ["x", "y", "pressure"] as const) {
            const step = (seedCurve.end[key] - seedCurve.start[key]) / 3;
            const candidateStartTan = this.candidateStartTan[key];
            const candidateEndTan = this.candidateEndTan[key];

            seedCurve.startTan[key] = seedCurve.start[key]
                + step
                + (this.sumEndTanCoeffSq * candidateStartTan - this.sumStartTanEndTanCoeff * candidateEndTan) / determinant;
            seedCurve.endTan[key] = seedCurve.end[key]
                - step
                + (this.sumStartTanCoeffSq * candidateEndTan - this.sumStartTanEndTanCoeff * candidateStartTan) / determinant;
        }


        seedCurve.startTan.pressure = clamp(seedCurve.startTan.pressure, 0, 1);
        seedCurve.endTan.pressure = clamp(seedCurve.endTan.pressure, 0, 1);
    }
}


class CurveFitter {
    /**
     * arcLengths[i] = cumulative arc length of the start of segment i elapsed since the start of the curve 
     */
    private readonly arcLengthOfSegmentStart: Float64Array;

    constructor(private readonly brushPoints: BrushPoint[]) {
        this.arcLengthOfSegmentStart = new Float64Array(brushPoints.length);

        for (let i = 1; i < brushPoints.length; i++) {
            this.arcLengthOfSegmentStart[i] = this.arcLengthOfSegmentStart[i - 1] + distance(brushPoints[i - 1], brushPoints[i]);
        }
    }

    curves() {
        if (this.arcLengthOfSegmentStart.at(-1)! === 0) {
            const point = this.brushPoints[0];
            return [new Cubic(point, point, point, point)];
        }


        const curves: Cubic[] = [];

        // like binary search but asymmetric
        let startIndex = 0;

        // start with attempting to fit and split the entire [0, n] interval in a single bezier
        const endIndices = [this.brushPoints.length - 1];

        while (startIndex < this.brushPoints.length - 1) {
            const endIndex = endIndices.at(-1)!;

            // find the best bezier for this set of points 
            const fitCurve = this.fitCubic(startIndex, endIndex);

            // find the sample that deviates the most from the fit curve
            const splitIndex = this.findPointIndexWithLargestErrorAboveTolerance(fitCurve, startIndex, endIndex);
            if (splitIndex !== null) {
                // this fit curve is outside of the allowed tolerances and needs to be split.
                // keep the end index for the curent iteration, and use the split index as the end for the next iteration
                // the end indices array will function as a stack
                endIndices.push(splitIndex);
                continue;
            }

            // this fit curve is within the allowed tolerances yay!

            curves.push(fitCurve);
            
            // this means that every fit curve covering up to endIndex is within the tolerance. we can shift the
            // start index forward to where we still haven't found sufficient fits

            startIndex = endIndex;
            endIndices.pop();
        }

        return curves;
    }

    /**
     * 
     * @param startIndex 
     * @param endIndex 
     * @returns the least-squares best fit bezier that has the provided start and end vertices
     */
    private fitCubic(startIndex: number, endIndex: number) {
        const curve = new Cubic(this.brushPoints[startIndex], new BrushPoint(), new BrushPoint(), this.brushPoints[endIndex]);
        const system = new LeastSquaresSolver();

        for (let i = startIndex + 1; i < endIndex; i++) {
            system.add(curve, this.brushPoints[i], this.progressBetween(i, startIndex, endIndex));
        }

        system.solve(curve);
        return curve;
    }

    /**
     * 
     * @param targetIndex 
     * @param startIndex 
     * @param endIndex 
     * @returns in the subcurve starting at `startSegmentIndex` and ending at `endSegmentIndex`, the progress ∈ [0, 1],
     * as a fraction of the total length of the curve, where the start of `targetSegmentIndex` lies
     */
    private progressBetween(targetIndex: number, startIndex: number, endIndex: number) {
        const totalArcLength = this.arcLengthOfSegmentStart[endIndex] - this.arcLengthOfSegmentStart[startIndex];

        if (totalArcLength === 0) {
            return (targetIndex - startIndex) / (endIndex - startIndex);
        }

        return (this.arcLengthOfSegmentStart[targetIndex] - this.arcLengthOfSegmentStart[startIndex]) / totalArcLength;
    }

    private findPointIndexWithLargestErrorAboveTolerance(curve: Cubic, startIndex: number, endIndex: number) {
        let maxNormalizedError = -Infinity;
        let argmaxErrorIndex: number | null = null;

        for (let currentIndex = startIndex + 1; currentIndex < endIndex; currentIndex++) {
            const brushPoint = this.brushPoints[currentIndex];

            const sample = curve.sample(this.progressBetween(currentIndex, startIndex, endIndex));

            // divide by individual distance/pressure tolerances to make comparison fairer
            const normalizedError = Math.max(
                distance(brushPoint, sample) / positionTolerance,
                Math.abs(brushPoint.pressure - sample.pressure) / pressureTolerance,
            );

            if (normalizedError > maxNormalizedError) {
                maxNormalizedError = normalizedError;
                argmaxErrorIndex = currentIndex;
            }
        }

        if (maxNormalizedError <= normalizedTolerance) {
            return null;
        }

        return argmaxErrorIndex;
    }
}


export class BrushBspline {
    readonly brushWidth: number;
    readonly curves: Cubic[];

    constructor(strokeData: BrushStrokeData) {
        this.brushWidth = strokeData.brushWidth;
        this.curves = new CurveFitter(strokeData.points).curves();
    }

    private *samples() {
        for (const curve of this.curves) {
            const linearLength = distance(curve.start, curve.startTan)
                + distance(curve.startTan, curve.endTan)
                + distance(curve.endTan, curve.end);
            const nSamples = Math.ceil(linearLength);

            yield curve.start;

            for (let t = 1; t < nSamples; t++) {
                yield curve.sample(t / nSamples);
            }
        }

        yield this.curves.at(-1)!.end;
    }

    constructDabs() {
        const stroke = new BrushStroke({
            startPoint: this.curves[0].start,
            brushWidth: this.brushWidth,
        });

        const {dabs} = stroke.extend(this.samples());
        if (dabs.length === 0) {
            dabs.push(stroke.firstDab());
        }

        return dabs;
    }
}
