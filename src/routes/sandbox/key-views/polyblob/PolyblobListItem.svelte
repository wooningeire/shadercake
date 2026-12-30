<script lang="ts">
import { store } from "../Store.svelte";
import { type Polyblob } from "./Polyblob.svelte";

let {
    polyblob,
}: {
    polyblob: Polyblob,
} = $props();
</script>


<primitive-list-item>
    <contour-label>
        <input
            type="text"
            bind:value={polyblob.label}
            placeholder="polyblob label"
        />
    </contour-label>

    <button
        onclick={() => store.selectedPolyblob = polyblob}
        disabled={store.selectedPolyblob === polyblob}
    >view</button>
</primitive-list-item>

<style lang="scss">
primitive-list-item {
    display: flex;
    align-items: stretch;
    gap: 0.5em;
}
</style>