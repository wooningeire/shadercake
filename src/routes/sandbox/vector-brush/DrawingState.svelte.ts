import { BrushBspline } from "./BrushBspline";
import type { BrushPoint, BrushStrokeData } from "./StrokeDraw";
import { StrokeEntry, type StrokePostprocessing } from "./StrokeEntry";
import { StrokeHitTester } from "./StrokeHitTester";


export class DrawingState {
    brushWidthBase = $state(16);
    postprocessing = $state<StrokePostprocessing>("bspline");

    readonly entries = $state<StrokeEntry[]>([]);
    selected = $state<StrokeEntry | null>(null);
    vectorMarkup = $state("[]");


    finishStroke(data: BrushStrokeData) {
        let spline = null;

        switch (this.postprocessing) {
            case "none":
                this.entries.push(new StrokeEntry("none", data));
                break;

            case "bspline":
                spline = new StrokeEntry("bspline", new BrushBspline(data));
                this.entries.push(spline);
                break;
        }

        this.updateMarkup();
        return spline;
    }

    updateMarkup() {
        this.vectorMarkup = JSON.stringify(this.entries, null, 4);
    }


    select(point: BrushPoint) {
        const hit = new StrokeHitTester(point);

        for (let i = this.entries.length - 1; i >= 0; i--) {
            const entry = this.entries[i];

            if (hit.test(entry)) {
                this.selected = entry;
                return;
            }
        }

        this.selected = null;
    }
}
