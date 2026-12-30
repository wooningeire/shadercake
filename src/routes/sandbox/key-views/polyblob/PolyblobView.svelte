<script lang="ts">
import type { GpuRunner } from "../GpuRunner.svelte";
import type { Scene } from "../Scene.svelte";
import OrbitCanvas from "../viewport/OrbitCanvas.svelte";
import { OrbitCanvasState } from "../viewport/OrbitCanvasState.svelte";
import type { OrthoView } from "./Polyblob.svelte";


let {
    scene,
    runner,
    view,
}: {
    scene: Scene,
    runner: GpuRunner | null,
    view: OrthoView,
} = $props();

const canvasState = new OrbitCanvasState();
canvasState.camera.orthoHeightY = 2.5;
</script>

<polyblob-view>
    <OrbitCanvas
        {canvasState}
        {scene}
        {runner}
        fixedView={view}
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
