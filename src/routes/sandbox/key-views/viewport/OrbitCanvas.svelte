<script lang="ts">
import { Draggable } from "@vaie/hui";
import { OrbitCanvasState } from "./OrbitCanvasState.svelte";


let {
    canvasState = $bindable(),
    width = 100,
    height = 100,
}: {
    canvasState: OrbitCanvasState,
    width?: number,
    height?: number,
} = $props();


$effect(() => {
    if (canvasState.camera === null) return;

    canvasState.camera.ortho = canvasState.ortho;

    if (canvasState.currentOrthoView !== null) {
        canvasState.orbit.lat = canvasState.currentOrthoView.lat;
        canvasState.orbit.long = canvasState.currentOrthoView.long;
    }

    canvasState.input?.cancel();
});

</script>

<Draggable
    onDown={({ button, pointerEvent }) => {
        if (button !== 1) return;

        canvasState.canvas?.requestPointerLock();
    }}

    onDrag={async ({ movement, button, pointerEvent }) => {
        if (button !== 1) return;


        if (pointerEvent.shiftKey) {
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
                if (event.button === 1 && !canvasState.input?.active) {
                    onpointerdown(event);
                }
            }}
            onwheel={event => {
                canvasState.input?.cancel();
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
