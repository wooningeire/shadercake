<script lang="ts">
    import { store } from "../Store.svelte";
import { createDefaultSpline } from "./createDefaultSpline";
import type { OrthoView, Polyblob } from "./Polyblob.svelte";

let {
    polyblob,
    orthoView,
}: {
    polyblob: Polyblob,
    orthoView: OrthoView,
} = $props();

const createView = () => {
    polyblob.views.set(orthoView, createDefaultSpline());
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
