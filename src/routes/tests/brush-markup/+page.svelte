<script lang="ts">
import type { BrushStrokeData } from "./BrushStroke";
import { GpuRunner } from "./GpuRunner.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let brushWidthBase = $state(16);

const brushStrokes: BrushStrokeData[] = [];
let vectorMarkup = $state("[]");

GpuRunner.mount({
    getCanvas: () => canvas,
    getBrushWidthBase: () => brushWidthBase,
    onStrokeCommit: (strokeData) => {
        brushStrokes.push(strokeData);
        vectorMarkup = JSON.stringify(brushStrokes, null, 4);
    },
});


const renderVectorMarkup = () => {

};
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

        <textarea
            bind:value={vectorMarkup}
        ></textarea>

        <button onclick={renderVectorMarkup}>render</button>
    </settings-panel>

    <canvas-container>
        <canvas
            width={600}
            height={600}
            bind:this={canvas}
        ></canvas>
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

textarea {
    resize: vertical;
    min-height: 10em;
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
