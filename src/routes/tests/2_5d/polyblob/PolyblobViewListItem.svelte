<script lang="ts">
import { Bspline, type OrthoView, type Polyblob } from "./Polyblob.svelte";

let {
    polyblob,
    orthoView,
}: {
    polyblob: Polyblob,
    orthoView: OrthoView,
} = $props();

const asBspline = (points: [number, number, number][]) => new Bspline(points.map(point => new Float32Array(point)));

const createView = () => {
    polyblob.views.set(orthoView, asBspline([
        // top
        [0.5, 0, 0.75], [0.4, 0, 0.8], [-0.4, 0, 0.8],
        // top left
        [-0.5, 0, 0.75], [-0.6, 0, 0.7], [-0.7, 0, 0.6],
        // left
        [-0.75, 0, 0.5], [-0.8, 0, 0.4], [-0.8, 0, -0.4],
        // bottom left
        [-0.75, 0, -0.5], [-0.7, 0, -0.6], [-0.6, 0, -0.7],
        // bottom
        [-0.5, 0, -0.75], [-0.4, 0, -0.8], [0.4, 0, -0.8],
        // bottom right
        [0.5, 0, -0.75], [0.6, 0, -0.7], [0.7, 0, -0.6],
        // right
        [0.75, 0, -0.5], [0.8, 0, -0.4], [0.8, 0, 0.4],
        // top right
        [0.75, 0, 0.5], [0.7, 0, 0.6], [0.6, 0, 0.7],
        [0.5, 0, 0.75], 
    ]));
};

const deleteView = () => {
    polyblob.views.delete(orthoView);
};
</script>

<primitive-view>
    {orthoView.label}

    {#if polyblob.views.has(orthoView)}
        <button>edit view pos</button>
        <button>edit world pos</button>
        <button onclick={deleteView}>delete</button>
    {:else}
        <button onclick={createView}>create</button>
    {/if}
</primitive-view>