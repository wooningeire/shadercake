<script lang="ts">
import { onDestroy, onMount } from "svelte";
import { vec3 } from "wgpu-matrix";
import { Silhouette } from "./polyblob/Silhouette.svelte";
import { GpuRunner } from "./GpuRunner.svelte";
import { createBsplineTriangleStrip } from "./polyblob/sampleClosedBspline";
import {
    createBasisMeshesFromReferenceViews,
    findLoftSections,
    type ReferenceViewCurve,
    type MeshStrip,
} from "./polyblob/createMeshFromViews";
import {
    createMeshBlend,
    createMeshesByAxis,
    SKETCH_VIEWS,
    type MeshesByAxis,
} from "./polyblob/meshesByAxis";
import { Bspline, orthoViews, Polyblob, type OrthoView } from "./polyblob/Polyblob.svelte";
import PolyblobListItem from "./polyblob/PolyblobListItem.svelte";
import { SvelteMap } from "svelte/reactivity";
import { store } from "./Store.svelte";
import OrbitCanvas from "./viewport/OrbitCanvas.svelte";
import { OrbitCanvasState } from "./viewport/OrbitCanvasState.svelte";
import PolyblobView from "./polyblob/PolyblobView.svelte";

let runner = $state<GpuRunner | null>(null);
const abortController = new AbortController();


onMount(async () => {
    if (mainCanvasState.canvas === null) throw new TypeError("canvas not loaded");

    const polyblob = addPolyblob();
    polyblob.views.set(orthoViews.facingNegX, createDefaultSpline());
    polyblob.views.set(orthoViews.facingNegY, createDefaultSpline());
    polyblob.views.set(orthoViews.facingNegZ, createDefaultSpline());

    runner = await GpuRunner.create({
        canvas: mainCanvasState.canvas,
        signal: abortController.signal,
    });
});

onDestroy(() => {
    abortController.abort("destroyed");
    runner?.destroy();
});




const polyblobs = $state(new SvelteMap<string, Polyblob>());

const addPolyblob = () => {
    let id: string;
    do {
        id = crypto.randomUUID();
    } while (polyblobs.has(id));

    const polyblob = new Polyblob({
        id,
        label: id,
    });
    polyblobs.set(id, polyblob);

    store.selectedPolyblob = polyblob;
    return polyblob;
};

const createDefaultSpline = () => {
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

    return new Bspline(
        outline.map(([horizontal, vertical]) => new Float32Array([horizontal, vertical, 0])),
    );
};

const addView = () => {
    if (store.selectedPolyblob === null) return;
    if (mainCanvasState.currentOrthoView === null) return;
    if (store.selectedPolyblob.views.has(mainCanvasState.currentOrthoView)) return;

    store.selectedPolyblob.views.set(mainCanvasState.currentOrthoView, createDefaultSpline());
};


const beginDrawSilhouette = (view: OrthoView) => {
    const polyblob = store.selectedPolyblob;
    if (polyblob === null || !SKETCH_VIEWS.includes(view)) return;

    return (silhouette: Silhouette) => {
        if (store.selectedPolyblob === polyblob) {
            polyblob.views.set(view, silhouette);
        }
    };
};


const bsplineStrips = $derived.by(() => {
    const strips: Float32Array[] = [];

    for (const polyblob of polyblobs.values()) {
        for (const [orthoView, spline] of polyblob.views) {
            strips.push(createBsplineTriangleStrip(spline.samples, orthoView));
        }
    }

    return strips;
});

const mesherInputs = $derived.by(() => {
    const referenceViewCurves: ReferenceViewCurve[][] = [];
    const axisMeshSets: MeshesByAxis[] = [];


    for (const polyblob of polyblobs.values()) {
        const negXPoints = polyblob.views.get(orthoViews.facingNegX)?.samples ?? null;
        const negYPoints = polyblob.views.get(orthoViews.facingNegY)?.samples ?? null;
        const negZPoints = polyblob.views.get(orthoViews.facingNegZ)?.samples ?? null;

        if (negZPoints !== null) {
            const meshesByAxis = createMeshesByAxis(polyblob.views);
            if (meshesByAxis !== null) {
                axisMeshSets.push(meshesByAxis);
            }
        } else if (negXPoints !== null && negYPoints !== null) {
            referenceViewCurves.push(findLoftSections(negXPoints, negYPoints));
        }
    }

    return { referenceViewCurves, axisMeshSets };
});

const meshStrips = $derived.by(() => {
    const strips: MeshStrip[] = [];

    const turnFromFront = mainCanvasState.orbit.long - orthoViews.facingNegY.long;
    const sideViewFac = Math.sin(turnFromFront) ** 2;

    for (const referenceViewCurve of mesherInputs.referenceViewCurves) {
        strips.push(...createBasisMeshesFromReferenceViews(referenceViewCurve, sideViewFac));
    }


    if (mesherInputs.axisMeshSets.length > 0) {
        const cameraForward = vec3.transformMat4([0, 0, -1], mainCanvasState.orbit.orientation);
        for (const meshesByAxis of mesherInputs.axisMeshSets) {
            strips.push(...createMeshBlend(meshesByAxis, cameraForward));
        }
    }

    return strips;
});

const mainCanvasState = new OrbitCanvasState();
const silhouette = $derived.by(() => {
    const view = mainCanvasState.currentOrthoView;
    if (view === null) {
        return null;
    }

    const outline = store.selectedPolyblob?.views.get(view);
    if (outline instanceof Silhouette) {
        return outline;
    }

    return null;
});

$effect(() => {
    silhouette?.project(mainCanvasState.projection);

    runner?.draw({
        camera: mainCanvasState.camera,
        controls: silhouette?.entry ?? null,
        bsplineStrips,
        meshStrips,
        sketchPreviewStrip: mainCanvasState.sketchPreviewStrip,
    });
});


const setMainCanvasOrhtoView = (view: OrthoView) => {
    mainCanvasState.currentOrthoView = view;
};
</script>

<main>
    <outline-panel>
        <primitive-list>
            <h3>polyblobs</h3>

            <button onclick={addPolyblob}>add polyblob</button>

            {#each polyblobs.values() as polyblob (polyblob.id)}
                <PolyblobListItem {polyblob} />
            {:else}
                <notice->no polyblobs yet in this scene</notice->
            {/each}
        </primitive-list>

        <!-- <textarea></textarea> -->

        <polyblob-views>
            <h3>views</h3>

            <button
                onclick={addView}
                disabled={store.selectedPolyblob === null || mainCanvasState.currentOrthoView === null}
            >add view</button>

            {#if store.selectedPolyblob !== null}
                {#if mainCanvasState.currentOrthoView === null}
                    <notice->select an ortho camera angle before adding a view</notice->
                {/if}

                {#each store.selectedPolyblob.views as [view, bspline]}
                    <PolyblobView
                        {bspline}
                        {view}
                    />
                {:else}
                    <notice->no views on this polyblob yet</notice->
                {/each}
            {:else}
                <notice->no polyblob is being viewed</notice->
            {/if}
        </polyblob-views>
    </outline-panel>


    <canvas-container>
        <OrbitCanvas
            canvasState={mainCanvasState}
            {silhouette}
            {beginDrawSilhouette}
            width={600}
            height={600}
        />

        <camera-controls>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingPosX)}>+X</button>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingPosY)}>+Y</button>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingPosZ)}>+Z</button>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingNegX)}>-X</button>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingNegY)}>-Y</button>
            <button onclick={() => setMainCanvasOrhtoView(orthoViews.facingNegZ)}>-Z</button>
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

primitive-list,
polyblob-views {
    display: flex;
    flex-direction: column;
    gap: 0.5em;
    align-items: flex-start;
}



canvas-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

camera-controls {
    display: grid;
    grid-template-columns: repeat(3, auto);
}
</style>
