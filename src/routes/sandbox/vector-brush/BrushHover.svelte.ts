import type { DrawingState } from "./DrawingState.svelte";
import { brushPointFromEvent, type BrushPoint } from "./StrokeDraw";
import { StrokeHitTester } from "./StrokeHitTester";


export class BrushHover {
    private point = $state.raw<BrushPoint | null>(null);
    private insert = $state(false);
    private select = $state(false);

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly drawing: DrawingState,
    ) {}


    readonly target = $derived.by(() => {
        if (this.point === null) return null;

        const tester = new StrokeHitTester(this.point);
        return this.drawing.hit(tester, this.insert, this.select)?.target ?? null;
    });


    listen(signal: AbortSignal) {
        this.canvas.addEventListener("pointerleave", this.clear, {signal});
        this.canvas.addEventListener("pointercancel", this.clear, {signal});
        window.addEventListener("blur", this.clear, {signal});

        window.addEventListener("keydown", this.modifiers, {signal});
        window.addEventListener("keyup", this.modifiers, {signal});
    }


    private modifiers = (event: KeyboardEvent | PointerEvent) => {
        this.insert = event.shiftKey;
        this.select = event.ctrlKey || event.metaKey;
    };

    clear = () => {
        this.point = null;
    };

    update(event: PointerEvent) {
        if (event.pointerType === "touch" || event.buttons !== 0) {
            this.clear();
            return;
        }

        const point = brushPointFromEvent(event, this.canvas);
        if (point.x < 0 || point.y < 0 || point.x >= this.canvas.width || point.y >= this.canvas.height) {
            this.clear();
            return;
        }

        this.modifiers(event);
        this.point = point;
    }
}
