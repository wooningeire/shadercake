<script lang="ts">
import type { Bspline, OrthoView } from "./Polyblob.svelte";

let {
    bspline,
    view,
}: {
    bspline: Bspline,
    view: OrthoView,
} = $props();
</script>
