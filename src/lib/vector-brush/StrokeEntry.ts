import { BrushBspline } from "./BrushBspline";
import { StrokeDraw, type BrushStrokeData } from "./StrokeDraw";

export type StrokePostprocessing = "none" | "bspline";
export type BrushstrokeData<T extends StrokePostprocessing = StrokePostprocessing> =
    T extends "none" ? BrushStrokeData :
    T extends "bspline" ? BrushBspline :
    never;


export class StrokeEntry<T extends StrokePostprocessing = StrokePostprocessing> {
    constructor(
        readonly format: T,
        readonly data: BrushstrokeData<T>,
    ) {} 


    constructDabs() {
        const data = this.data;

        if (data instanceof BrushBspline) {
            const stroke = new StrokeDraw(data.curves[0].start, data.brushWidth);
            return stroke.replay(data.samples());
        }

        const points = data.points.values();
        const stroke = new StrokeDraw(points.next().value!, data.brushWidth);

        return stroke.replay(points);
    }
}
