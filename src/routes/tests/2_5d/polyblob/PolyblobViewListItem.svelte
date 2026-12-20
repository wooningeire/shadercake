<script lang="ts">
import type { OrthoView, Polyblob } from "./Polyblob.svelte";

let {
    polyblob,
    orthoView,
}: {
    polyblob: Polyblob,
    orthoView: OrthoView,
} = $props();
</script>

<primitive-view>
    {orthoView.label}

    {#if polyblob.views.has(orthoView)}
        <button>edit view pos</button> <button>edit world pos</button> <button>delete</button>
    {:else}
        <button>create</button>
    {/if}
</primitive-view>