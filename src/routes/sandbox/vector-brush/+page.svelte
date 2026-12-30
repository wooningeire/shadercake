<script lang="ts">
import { BrushBspline } from "./BrushBspline";
import { GpuRunner } from "./GpuRunner.svelte";
    import { BrushstrokeEntry, type StrokePostprocessing } from "./BrushstrokeEntry";
    import BrushstrokeEntryList from "./BrushstrokeEntryList.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let brushWidthBase = $state(16);


let postprocessing = $state<StrokePostprocessing>("bspline");


const brushstrokeEntries: BrushstrokeEntry[] = $state([]);
let selectedBrushstroke = $state<BrushstrokeEntry | null>(null);
let vectorMarkup = $state("[]");

GpuRunner.mount({
    getSelectedBrushstroke: () => selectedBrushstroke,
    getCanvas: () => canvas,
    getBrushWidthBase: () => brushWidthBase,
    onFinishStroke: (strokeData) => {
        let spline = null;

        switch (postprocessing) {
            case "none":
                brushstrokeEntries.push(new BrushstrokeEntry("none", strokeData));
                break;

            case "bspline":
                spline = new BrushBspline(strokeData);
                brushstrokeEntries.push(new BrushstrokeEntry("bspline", spline));
                break;
        }

        vectorMarkup = JSON.stringify(brushstrokeEntries, null, 4);

        return spline;
    },
});


const renderVectorMarkup = () => {

};
</script>

<main>
    <settings-panel>
        <h3>stroke width</h3>

        <label>
            <input
                type="range"
                bind:value={brushWidthBase}
                min={0}
                max={50}
            />

            {brushWidthBase.toFixed(2)}
        </label>

        <h3>stroke postprocessing</h3>

        <label>
            <input
                type="radio"
                bind:group={postprocessing}
                value="none"
            />

            none
        </label>

        <label>
            <input
                type="radio"
                bind:group={postprocessing}
                value="bspline"
            />

            bspline
        </label>

        <h3>outliner</h3>

        <BrushstrokeEntryList
            {brushstrokeEntries}
            bind:selected={selectedBrushstroke}
        />

        <h3>text editor</h3>

        <textarea
            bind:value={vectorMarkup}
        ></textarea>

        <button onclick={renderVectorMarkup}>render</button>
    </settings-panel>

    <canvas-panel>
        <canvas-container>
            <canvas
                width={600}
                height={600}
                bind:this={canvas}
            ></canvas>
        </canvas-container>
    </canvas-panel>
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

canvas-panel {
    display: grid;

    place-items: center;
}

canvas-container {
    background: oklch(0.25 0.01 190 / 0.2);
    touch-action: none;
}
</style>
