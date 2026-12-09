<script lang="ts">
import {Draggable} from "@vaie/hui";
import { GpuRunner } from "./GpuRunner.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

GpuRunner.mount({
    getCanvas: () => canvas,
});
</script>

<main>
    <textarea></textarea>

    <canvas-container>
        <Draggable
            onDown={console.log}
            onDrag={console.log}
            onUp={console.log}
        >
            {#snippet dragTarget({onpointerdown})}
                <canvas
                    width={800}
                    height={800}
                    {onpointerdown}
                    bind:this={canvas}
                ></canvas>
            {/snippet}
        </Draggable>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: calc(max(100vw, 100em));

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

textarea {
    flex-grow: 1;
}

canvas-container {
    display: grid;

    place-items: center;
}

canvas {
    background: oklch(0.25 0.01 190 / 0.2);
}
</style>