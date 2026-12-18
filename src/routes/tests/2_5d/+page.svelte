<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { Camera } from "./Camera.svelte";
    import { CameraOrbit } from "./CameraOrbit.svelte";
import { GpuRunner } from "./GpuRunner.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let runner = $state<GpuRunner | null>(null);
const abortController = new AbortController();

const cameraOrbit = new CameraOrbit();
const camera = new Camera({
    controlScheme: cameraOrbit,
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
        camera
    });
});
</script>

<main>
    <textarea></textarea>

    <canvas-container>
        <canvas width={800} height={800} bind:this={canvas}></canvas>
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
