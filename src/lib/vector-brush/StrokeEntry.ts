import type { BrushBspline } from "./BrushBspline";
import { StrokeDraw, type BrushStrokeData } from "./StrokeDraw";

type StrokeData = {
    none: BrushStrokeData,
    bspline: BrushBspline,
};

export type StrokePostprocessing = keyof StrokeData;
export type Stroke = {
    [Format in StrokePostprocessing]: StrokeEntry<Format>;
}[StrokePostprocessing];


export class StrokeEntry<Format extends StrokePostprocessing> {
    constructor(
        readonly format: Format,
        readonly data: StrokeData[Format],
    ) {}


    constructDabs(this: Stroke) {
        const {format, data} = this;

        if (format === "bspline") {
            const stroke = new StrokeDraw(data.curves[0].start, data.brushWidth);
            return stroke.replay(data.samples());
        }

        const points = data.points.values();
        const stroke = new StrokeDraw(points.next().value!, data.brushWidth);

        return stroke.replay(points);
    }
}
