import { BrushBspline } from "./BrushBspline";
import type { BrushStrokeData } from "./StrokeDraw";
import { StrokeEntry, type StrokePostprocessing } from "./StrokeEntry";
import type { StrokeHitTester } from "./StrokeHitTester";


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


    hit(tester: StrokeHitTester, insert: boolean, select: boolean) {
        if (select) {
            return tester.find(this.entries, insert);
        }

        return tester.hit(this.selected, insert);
    }
}
