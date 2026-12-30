<script lang="ts">
import { Draggable } from "@vaie/hui";
import { getAbortSignal } from "svelte";
import type { GpuRunner } from "../GpuRunner.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";
import type { Scene } from "../Scene.svelte";
import { OrbitCanvasState } from "./OrbitCanvasState.svelte";
import { SilhouetteInput } from "./SilhouetteInput.svelte";


let {
    canvasState,
    scene,
    runner,
    fixedView,
    width = 100,
    height = 100,
}: {
    canvasState: OrbitCanvasState,
    scene: Scene,
    runner: GpuRunner | null,
    fixedView?: OrthoView,
    width?: number,
    height?: number,
} = $props();


const meshStrips = $derived(scene.meshStrips(canvasState.orbit));
const input = $derived.by(() => {
    const {canvas} = canvasState;
    if (!canvas) {
        return null;
    }

    return new SilhouetteInput(canvas, canvasState, scene.polyblobs);
});


$effect(() => {
    if (fixedView) {
        canvasState.currentOrthoView = fixedView;
    }

    canvasState.camera.ortho = canvasState.ortho;

    if (canvasState.currentOrthoView !== null) {
        canvasState.orbit.lat = canvasState.currentOrthoView.lat;
        canvasState.orbit.long = canvasState.currentOrthoView.long;
    }

    input?.cancel();
});


$effect(() => {
    const {canvas} = canvasState;
    const editor = input;
    const renderer = runner;

    if (canvas === null || renderer === null || editor === null) {
        return;
    }

    const viewport = renderer.viewport(canvas);
    if (!viewport) {
        return;
    }

    editor.listenForStrokes(getAbortSignal());

    $effect(() => {
        editor.cancelStaleEdit();
        viewport.controlPoints.select(editor.selected);
        viewport.controlPoints.highlight(editor.target);

        renderer.draw(viewport, canvasState.camera, scene.bsplineStrips, meshStrips, editor.sketchPreviewStrip);
    });

    return () => {
        editor.cancel();
        viewport.destroy();
    };
});

</script>

<Draggable
    onDown={({ button, pointerEvent }) => {
        if (button !== 1) return;

        canvasState.canvas?.requestPointerLock();
    }}

    onDrag={async ({ movement, button, pointerEvent }) => {
        if (button !== 1) return;


        if (pointerEvent.shiftKey || fixedView) {
            canvasState.orbit.pan(movement);
        } else {
            canvasState.currentOrthoView = null;
            canvasState.orbit.turn(movement);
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
                if (event.button === 1 && !input?.active) {
                    onpointerdown(event);
                }
            }}
            onwheel={event => {
                input?.cancel();
                if (event.shiftKey && !canvasState.ortho) {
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
