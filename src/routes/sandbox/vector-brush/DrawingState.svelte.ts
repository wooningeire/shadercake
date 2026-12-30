import { BrushBspline } from "#lib/vector-brush/BrushBspline.ts";
import type { BrushStrokeData } from "#lib/vector-brush/StrokeDraw.ts";
import { StrokeEntry, type Stroke, type StrokePostprocessing } from "#lib/vector-brush/StrokeEntry.ts";


export class DrawingState {
    brushWidthBase = $state(16);
    postprocessing = $state<StrokePostprocessing>("bspline");

    readonly entries = $state<Stroke[]>([]);
    selected = $state<Stroke | null>(null);
    vectorMarkup = $state("[]");


    finishStroke(data: BrushStrokeData) {
        let spline = null;

        switch (this.postprocessing) {
            case "none":
                this.entries.push(new StrokeEntry("none", data));
                break;

            case "bspline":
                spline = new StrokeEntry("bspline", BrushBspline.fit(data));
                this.entries.push(spline);
                break;
        }

        this.updateMarkup();
        return spline;
    }

    updateMarkup() {
        this.vectorMarkup = JSON.stringify(this.entries, null, 4);
    }
}
