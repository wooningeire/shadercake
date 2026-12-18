<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { Camera } from "./Camera.svelte";
    import { CameraOrbit } from "./CameraOrbit.svelte";
import { GpuRunner } from "./GpuRunner.svelte";
    import { Draggable } from "@vaie/hui";
    import ControlKeys from "./ControlKeys.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let runner = $state<GpuRunner | null>(null);
const abortController = new AbortController();

const orbit = new CameraOrbit();
const camera = new Camera({
    controlScheme: orbit,
    screenDims: {
        width: () => 800,
        height: () => 800,
    },
});


onMount(async () => {
    if (canvas === null) throw new TypeError();

    runner = await GpuRunner.create({
        canvas,
        signal: abortController.signal,
    });
});

onDestroy(() => {
    abortController.abort("destroyed");
    runner?.destroy();
});


$effect(() => {
    runner?.draw({
        camera,
    });
});

let shift = $state(false);
</script>

<main>
    <textarea></textarea>

    <ControlKeys bind:shift />

    <canvas-container>
        <Draggable
            onDown={({ button, pointerEvent }) => {
                if (button !== 1) return;

                canvas?.requestPointerLock();
            }}

            onDrag={async ({ movement, button, pointerEvent }) => {
                if (button !== 1) return;
            
                if (!shift) {
                    orbit.turn(movement);
                } else {
                    orbit.pan(movement);
                }

                pointerEvent.preventDefault();
            }}

            onUp={({ pointerEvent }) => {
                document.exitPointerLock();
            }}
        >
            {#snippet dragTarget({ onpointerdown })}
                <canvas
                    width={800}
                    height={800}
                    bind:this={canvas}
                    {onpointerdown}
                ></canvas>
            {/snippet}
        </Draggable>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: calc(max(100vw, 80em));

    background: radial-gradient(
        oklch(0.8 0.05 230),
        oklch(0.6 0.09 290)
    );
    height: 100vh;
    overflow: hidden;
    padding: 2em;
    gap: 2em;
    
    display: flex;
    align-items: stretch;
}

textarea {
    flex-grow: 1;
}

canvas-container {
    display: grid;

    place-items: center;
}

canvas {
    background: oklch(0.25 0.01 350 / 0.2);
    touch-action: none;
}
</style>
