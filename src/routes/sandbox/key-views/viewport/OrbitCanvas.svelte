<script lang="ts">
import { Draggable } from "@vaie/hui";
import { Silhouette } from "../polyblob/Silhouette.svelte";
import ControlKeys from "../ControlKeys.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";
import { ActiveOutline, type CommitOutlineHandler, OrbitCanvasState } from "./OrbitCanvasState.svelte";
import {
    createSketchPreviewStrip,
    normalizeCanvasPoint,
} from "./sketchOutline";


let {
    canvasState = $bindable(),
    silhouette = null,
    beginDrawSilhouette: beginOutline,
    width = 100,
    height = 100
}: {
    canvasState: OrbitCanvasState,
    silhouette?: Silhouette | null,
    beginDrawSilhouette?: (view: OrthoView) => CommitOutlineHandler | undefined,
    width?: number,
    height?: number,
} = $props();


let activeOutline: ActiveOutline | null = null;

const startSketch = (event: PointerEvent) => {
    const { canvas, currentOrthoView } = canvasState;
    if (
        event.button !== 0 || !event.isPrimary || activeOutline !== null
        || canvas === null || currentOrthoView === null
    ) {
        return;
    }

    const commit = beginOutline?.(currentOrthoView);
    if (commit === undefined) {
        return;
    }

    const point = normalizeCanvasPoint(event, canvas);
    const edit = silhouette?.beginEdit(point, event.shiftKey) ?? null;
    if (event.shiftKey && edit === null) {
        return;
    }

    canvas.setPointerCapture(event.pointerId);
    activeOutline = new ActiveOutline(event.pointerId, canvas, [point], commit, edit);
};

const extendSketch = (event: PointerEvent) => {
    if (activeOutline?.pointerId !== event.pointerId) {
        return;
    }

    const { canvas, points, edit } = activeOutline;
    const point = normalizeCanvasPoint(event, canvas);
    if (edit !== null) {
        edit.move(point);
        return;
    }

    const previous = points[points.length - 1];
    if (point.x === previous.x && point.y === previous.y) {
        return;
    }

    points.push(point);
    canvasState.sketchPreviewStrip = createSketchPreviewStrip(points, canvas);
};

const clearSketch = (cancel = true) => {
    if (activeOutline === null) {
        return;
    }

    if (cancel) {
        activeOutline.edit?.cancel();
    }

    const { canvas, pointerId } = activeOutline;
    activeOutline = null;
    canvasState.sketchPreviewStrip = null;

    if (canvas.hasPointerCapture(pointerId)) {
        canvas.releasePointerCapture(pointerId);
    }
};

const finishSketch = (event: PointerEvent) => {
    if (activeOutline?.pointerId !== event.pointerId) {
        return;
    }

    const { points, commit, edit } = activeOutline;
    extendSketch(event);
    clearSketch(false);

    if (edit !== null) {
        return;
    }

    const outline = Silhouette.fit(points, canvasState.projection);
    if (outline !== null) {
        commit(outline);
    }
};

const cancelPointerSketch = (event: PointerEvent) => {
    if (activeOutline?.pointerId === event.pointerId) {
        clearSketch();
    }
};


$effect(() => {
    if (canvasState.camera === null) return;

    canvasState.camera.ortho = canvasState.ortho;

    if (canvasState.currentOrthoView !== null) {
        canvasState.orbit.lat = canvasState.currentOrthoView.lat;
        canvasState.orbit.long = canvasState.currentOrthoView.long;
    }

    clearSketch();
});

let shift = $state(false);

$effect(() => {
    const selected = silhouette;
    const edit = activeOutline?.edit;
    if (edit && edit.silhouette !== selected) {
        clearSketch();
    }
});

</script>

<ControlKeys bind:shift />

<Draggable
    onDown={({ button, pointerEvent }) => {
        if (button !== 1) return;

        canvasState.canvas?.requestPointerLock();
    }}

    onDrag={async ({ movement, button, pointerEvent }) => {
        if (button !== 1) return;


        if (!shift && canvasState.ortho) {
            canvasState.currentOrthoView = null;
        }

    
        if (!shift) {
            canvasState.orbit.turn(movement);
        } else {
            canvasState.orbit.pan(movement);
        }

        pointerEvent.preventDefault();
    }}

    onUp={() => {
        document.exitPointerLock();
    }}
>
    {#snippet dragTarget({ onpointerdown })}
        <canvas
            {width}
            {height}
            bind:this={canvasState.canvas}

            onpointerdown={event => {
                if (event.button === 1 && activeOutline === null) {
                    onpointerdown(event);
                } else {
                    startSketch(event);
                }
            }}
            onpointermove={extendSketch}
            onpointerup={finishSketch}
            onpointercancel={cancelPointerSketch}
            onlostpointercapture={cancelPointerSketch}
            onwheel={event => {
                clearSketch();
                if (shift && !canvasState.ortho) {
                    const radiusChangeFac = 2 ** (event.deltaY * -0.001);

                    canvasState.orbit.radius *= radiusChangeFac;
                    canvasState.camera.fovY = 2 * Math.atan(Math.tan(canvasState.camera.fovY / 2) / radiusChangeFac);
                    return;
                }

                if (canvasState.ortho) {
                    canvasState.camera.orthoHeightY *= 2 ** (event.deltaY * 0.001);
                } else {
                    canvasState.orbit.radius *= 2 ** (event.deltaY * 0.001);
                }
            }}
        ></canvas>
    {/snippet}
</Draggable>


<style lang="scss">
canvas {

    background: oklch(0.25 0.08 300 / 0.25);
    touch-action: none;
}
</style>
