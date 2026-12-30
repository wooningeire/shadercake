<script lang="ts">
    import { store } from "../Store.svelte";
import { Bspline, type OrthoView, type Polyblob } from "./Polyblob.svelte";

let {
    polyblob,
    orthoView,
}: {
    polyblob: Polyblob,
    orthoView: OrthoView,
} = $props();

const createView = () => {
    const outline: [number, number][] = [
        // top
        [0.5, 0.75], [0.4, 0.8], [-0.4, 0.8],
        // top left
        [-0.5, 0.75], [-0.6, 0.7], [-0.7, 0.6],
        // left
        [-0.75, 0.5], [-0.8, 0.4], [-0.8, -0.4],
        // bottom left
        [-0.75, -0.5], [-0.7, -0.6], [-0.6, -0.7],
        // bottom
        [-0.5, -0.75], [-0.4, -0.8], [0.4, -0.8],
        // bottom right
        [0.5, -0.75], [0.6, -0.7], [0.7, -0.6],
        // right
        [0.75, -0.5], [0.8, -0.4], [0.8, 0.4],
        // top right
        [0.75, 0.5], [0.7, 0.6], [0.6, 0.7],
    ];

    polyblob.views.set(orthoView, new Bspline(
        outline.map(([horizontal, vertical]) => new Float32Array([horizontal, vertical, 0])),
    ));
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
