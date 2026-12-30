import { BrushBspline } from "./BrushBspline";
import type { BrushPoint, BrushStrokeData } from "./BrushStroke";
import { BrushstrokeEntry, type StrokePostprocessing } from "./BrushstrokeEntry";
import { StrokeHitTester } from "./StrokeHitTester";


export class BrushDrawing {
    brushWidthBase = $state(16);
    postprocessing = $state<StrokePostprocessing>("bspline");

    readonly entries = $state<BrushstrokeEntry[]>([]);
    selected = $state<BrushstrokeEntry | null>(null);
    vectorMarkup = $state("[]");


    finishStroke(data: BrushStrokeData) {
        let spline = null;

        switch (this.postprocessing) {
            case "none":
                this.entries.push(new BrushstrokeEntry("none", data));
                break;

            case "bspline":
                spline = new BrushstrokeEntry("bspline", new BrushBspline(data));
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
