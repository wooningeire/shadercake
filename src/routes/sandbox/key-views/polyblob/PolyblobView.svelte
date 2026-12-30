<script lang="ts">
    import OrbitCanvas from "../viewport/OrbitCanvas.svelte";
    import { OrbitCanvasState } from "../viewport/OrbitCanvasState.svelte";
import type { Bspline, OrthoView } from "./Polyblob.svelte";
import type { Silhouette } from "./Silhouette.svelte";

let {
    bspline,
    view,
}: {
    bspline: Bspline | Silhouette,
    view: OrthoView,
} = $props();

const canvasState = new OrbitCanvasState();
</script>

<polyblob-view>
    <OrbitCanvas
        {canvasState}
    />

    <view-label>
        {view.label}
    </view-label>
</polyblob-view>

<style lang="scss">
polyblob-view {
    display: flex;
    align-items: center;
    gap: 1em;
}
</style>
