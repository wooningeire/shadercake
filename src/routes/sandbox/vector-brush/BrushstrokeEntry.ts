import { BrushBspline } from "./BrushBspline";
import { BrushStroke, type BrushStrokeData } from "./BrushStroke";

export type StrokePostprocessing = "none" | "bspline";
export type BrushstrokeData<T extends StrokePostprocessing = StrokePostprocessing> =
    T extends "none" ? BrushStrokeData :
    T extends "bspline" ? BrushBspline :
    never;


export class BrushstrokeEntry<T extends StrokePostprocessing = StrokePostprocessing> {
    constructor(
        readonly format: T,
        readonly data: BrushstrokeData<T>,
    ) {} 


    constructDabs() {
        const data = this.data;

        if (data instanceof BrushBspline) {
            const stroke = new BrushStroke(data.curves[0].start, data.brushWidth);
            return stroke.replay(data.samples());
        }

        const points = data.points.values();
        const stroke = new BrushStroke(points.next().value!, data.brushWidth);

        return stroke.replay(points);
    }
}
