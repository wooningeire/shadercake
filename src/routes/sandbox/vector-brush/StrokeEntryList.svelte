<script lang="ts">
import type { Stroke } from "#lib/vector-brush/StrokeEntry.ts";

let {
    brushstrokeEntries,
    selected = $bindable(),
}: {
    brushstrokeEntries: Stroke[],
    selected: Stroke | null,
} = $props();
</script>

<brushstroke-entry-list>
    {#each brushstrokeEntries as entry}
        {#if selected !== entry}
            <button onclick={() => {
                selected = entry;
            }}>select</button>
        {:else}
            <button onclick={() => {
                selected = null;
            }}>unselect</button>
        {/if}
    {:else}
        nothing yet
    {/each}
</brushstroke-entry-list>

<style lang="scss">
brushstroke-entry-list {
    display: flex;
    flex-direction: column;

    height: 15em;
    overflow-y: auto;
}
</style>
