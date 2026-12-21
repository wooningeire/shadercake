<script lang="ts">
import { onDestroy, onMount } from "svelte";
import { Camera } from "./Camera.svelte";
import { CameraOrbit } from "./CameraOrbit.svelte";
import { GpuRunner } from "./GpuRunner.svelte";
import { Draggable } from "@vaie/hui";
import ControlKeys from "./ControlKeys.svelte";
import { createBsplineTriangleStrip } from "./polyblob/bsplineStrip";
import { orthoViews, Polyblob, type OrthoView } from "./polyblob/Polyblob.svelte";
import PolyblobListItem from "./polyblob/PolyblobListItem.svelte";
    import { SvelteMap } from "svelte/reactivity";
    import { store } from "./Store.svelte";

let canvas = $state<HTMLCanvasElement | null>(null);

let runner = $state<GpuRunner | null>(null);
const abortController = new AbortController();

const orbit = new CameraOrbit();
const camera = new Camera({
    controlScheme: orbit,
    screenDims: {
        width: () => 800,
        height: () => 800,
    },
});


onMount(async () => {
    if (canvas === null) throw new TypeError();

    runner = await GpuRunner.create({
        canvas,
        signal: abortController.signal,
    });
});

onDestroy(() => {
    abortController.abort("destroyed");
    runner?.destroy();
});


let shift = $state(false);


const polyblobs = $state(new SvelteMap<string, Polyblob>());

const addPolyblob = () => {
    const polyblob = new Polyblob({
        label: "thingy",
    });
    polyblobs.set(polyblob.id, polyblob);
};

let currentOrthoView: OrthoView | null = $state.raw(null);
const ortho = $derived(currentOrthoView !== null);

$effect(() => {
    camera.ortho = ortho;

    if (currentOrthoView !== null) {
        orbit.lat = currentOrthoView.lat;
        orbit.long = currentOrthoView.long;
    }
});

const bsplineStrips = $derived.by(() => {
    const strips: Float32Array<ArrayBuffer>[] = [];

    for (const polyblob of polyblobs.values()) {
        for (const [orthoView, spline] of polyblob.views) {
            if (currentOrthoView === null || currentOrthoView === orthoView) {
                strips.push(createBsplineTriangleStrip(spline.points, orthoView));
            }
        }
    }

    return strips;
});

$effect(() => {
    runner?.draw({
        camera,
        bsplineStrips,
    });
});


</script>

<main>
    <!-- <textarea></textarea> -->
    <outline-panel>
        <outline-controls>
            <button onclick={addPolyblob}>add polyblob</button>
        </outline-controls>

        <primitive-list>
            {#each polyblobs.values() as polyblob (polyblob.id)}
                <PolyblobListItem {polyblob} />
            {:else}
                no polyblobs yet in this scene
            {/each}
        </primitive-list>

        <!-- <textarea></textarea> -->

        <polyblob-views>
            {#if store.selectedPolyblob !== null}
                {#each store.selectedPolyblob.views.values() as view}
                    views on the selected polyblob will appear here
                {:else}
                    no views on this polyblob yet
                {/each}
            {:else}
                no polyblob is being viewed
            {/if}
        </polyblob-views>
    </outline-panel>

    <ControlKeys bind:shift />

    <canvas-container>
        <Draggable
            onDown={({ button, pointerEvent }) => {
                if (button !== 1) return;

                canvas?.requestPointerLock();
            }}

            onDrag={async ({ movement, button, pointerEvent }) => {
                if (button !== 1) return;


                if (!shift && ortho) {
                    currentOrthoView = null;
                }

            
                if (!shift) {
                    orbit.turn(movement);
                } else {
                    orbit.pan(movement);
                }

                pointerEvent.preventDefault();
            }}

            onUp={({ pointerEvent }) => {
                document.exitPointerLock();
            }}
        >
            {#snippet dragTarget({ onpointerdown })}
                <canvas
                    width={600}
                    height={600}
                    bind:this={canvas}

                    {onpointerdown}
                    onwheel={event => {
                        if (shift && !ortho) {
                            const radiusChangeFac = 2 ** (event.deltaY * -0.001);

                            orbit.radius *= radiusChangeFac;
                            camera.fovY = 2 * Math.atan(Math.tan(camera.fovY / 2) / radiusChangeFac);
                            return;
                        }

                        if (ortho) {
                            camera.orthoHeightY *= 2 ** (event.deltaY * 0.001);
                        } else {
                            orbit.radius *= 2 ** (event.deltaY * 0.001);
                        }
                    }}
                ></canvas>
            {/snippet}
        </Draggable>

        <camera-controls>
            <button onclick={() => currentOrthoView = orthoViews.facingPosX}>+X</button>
            <button onclick={() => currentOrthoView = orthoViews.facingPosY}>+Y</button>
            <button onclick={() => currentOrthoView = orthoViews.facingPosZ}>+Z</button>
            <button onclick={() => currentOrthoView = orthoViews.facingNegX}>-X</button>
            <button onclick={() => currentOrthoView = orthoViews.facingNegY}>-Y</button>
            <button onclick={() => currentOrthoView = orthoViews.facingNegZ}>-Z</button>
        </camera-controls>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: calc(max(100vw, 40em));

    background: radial-gradient(
        oklch(0.6 0.05 230),
        oklch(0.3 0.09 290)
    );
    height: 100vh;
    overflow: hidden;
    padding: 2em;
    gap: 2em;
    
    display: flex;
    align-items: stretch;

    color: oklch(1 0 0);
}

outline-panel {
    flex-basis: 0;
    flex-grow: 1;
    flex-shrink: 1;

    display: flex;
    flex-direction: column;
    gap: 1em;
}

primitive-list {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.5em;
}



canvas-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

canvas {
    background: oklch(0.25 0.08 300 / 0.25);
    touch-action: none;
}

camera-controls {
    display: grid;
    grid-template-columns: repeat(3, auto);
}
</style>
