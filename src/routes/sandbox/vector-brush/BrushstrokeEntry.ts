import type { BrushBspline } from "./BrushBspline";
import type { BrushStrokeData } from "./BrushStroke";

export type StrokePostprocessing = "none" | "bspline";
export type BrushstrokeData<T extends StrokePostprocessing=any> =
    T extends "none" ? BrushStrokeData :
    T extends "bspline" ? BrushBspline :
    never;


export class BrushstrokeEntry<T extends StrokePostprocessing=any> {
    constructor(
        readonly format: T,
        readonly data: BrushstrokeData<T>,
    ) {} 

    isNone(): this is BrushstrokeEntry<"none"> {
        return this.format === "none";
    }

    isBspline(): this is BrushstrokeEntry<"bspline"> {
        return this.format === "bspline";
    }
}