<script lang="ts">
import { onDestroy, onMount, untrack } from "svelte";
import { Camera } from "./Camera.svelte";
import { CameraOrbit } from "./CameraOrbit.svelte";
import { GpuRunner } from "./GpuRunner.svelte";
import { Draggable } from "@vaie/hui";
import ControlKeys from "./ControlKeys.svelte";
import { clamp, PI } from "./math";
import type { Vec3 } from "wgpu-matrix";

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


$effect(() => {
    runner?.draw({
        camera,
    });
});

let shift = $state(false);


class Bspline {
    readonly points: Vec3[] = $state([]);
}

type View = {
    radius: number,
    lat: number,
    long: number,
    offset: Vec3,
};

class ViewDependentCurve {
    readonly id = crypto.randomUUID();
    viewX: Bspline | null = $state(null);
    viewY: Bspline | null = $state(null);
    viewZ: Bspline | null = $state(null);

    label: string = $state()!;

    constructor({
        label,
    }: {
        label: string,
    }) {
        this.label = label;
    }
}

const contours = $state<ViewDependentCurve[]>([]);

const addContour = () => {
    contours.push(new ViewDependentCurve({
        label: "thingy",
    }));
};


let ortho = $state(false);

$effect(() => {
    void ortho;
    untrack(() => {
        camera.ortho = ortho;
    });
});
</script>

<main>
    <!-- <textarea></textarea> -->
    <outline-panel>
        <outline-controls>
            <button onclick={addContour}>add blob</button>
        </outline-controls>

        <primitive-list>
            {#each contours as contour (contour.id)}
                <primitive-list-item>
                    <contour-label>{contour.label}</contour-label>

                    <contour-view-list>
                        <contour-view>X <button>edit view pos</button> <button>edit world pos</button></contour-view>
                        <contour-view>Y <button>edit view pos</button> <button>edit world pos</button></contour-view>
                        <contour-view>Z <button>edit view pos</button> <button>edit world pos</button></contour-view>
                    </contour-view-list>
                </primitive-list-item>
            {/each}
        </primitive-list>

        <textarea></textarea>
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
                    ortho = false;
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
                    width={800}
                    height={800}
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
            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI * 0.5;
                ortho = true;
            }}>+X</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = 0;
                ortho = true;
            }}>+Y</button>

            <button onclick={() => {
                orbit.lat = PI * -0.5;
                orbit.long = 0;
                ortho = true;
            }}>+Z</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI * 1.5;
                ortho = true;
            }}>-X</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI;
                ortho = true;
            }}>-Y</button>

            <button onclick={() => {
                orbit.lat = PI * 0.5;
                orbit.long = 0;
                ortho = true;
            }}>-Z</button>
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
}

primitive-list {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1em;
}

primitive-list-item {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.5em;
}

contour-view-list {
    display: flex;
    flex-direction: column;
    align-items: stretch;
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
