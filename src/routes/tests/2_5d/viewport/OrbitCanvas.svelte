<script lang="ts">
import { Draggable } from "@vaie/hui";
import ControlKeys from "../ControlKeys.svelte";
import { OrbitCanvasState } from "./OrbitCanvasState.svelte";


let {
    canvasState = $bindable(),
    width = 100,
    height = 100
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
});

let shift = $state(false);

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

            {onpointerdown}
            onwheel={event => {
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