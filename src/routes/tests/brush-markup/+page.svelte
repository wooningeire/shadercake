<script lang="ts">
import { GpuRunner } from "./GpuRunner.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let brushWidthBase = $state(16);

GpuRunner.mount({
    getCanvas: () => canvas,
    getBrushWidthBase: () => brushWidthBase,
});
</script>

<main>
    <settings-panel>
        <label>
            brush width
            
            <input
                type="range"
                bind:value={brushWidthBase}
                min={0}
                max={50}
            />

            {brushWidthBase.toFixed(2)}
        </label>

        <textarea></textarea>
    </settings-panel>

    <canvas-container>
        <canvas width={600} height={600} bind:this={canvas}></canvas>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: calc(max(100vw, 50em));

    background: radial-gradient(
        oklch(0.8 0.05 140),
        oklch(0.6 0.06 170)
    );
    height: 100vh;
    overflow: hidden;
    padding: 2em;
    gap: 2em;
    
    display: flex;
    align-items: stretch;
}

settings-panel {
    flex-grow: 1;

    display: flex;
    flex-direction: column;
}

canvas-container {
    display: grid;

    place-items: center;
}

canvas {
    background: oklch(0.25 0.01 190 / 0.2);
    touch-action: none;
}
</style>
