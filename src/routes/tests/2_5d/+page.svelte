<script lang="ts">
    import { onDestroy, onMount } from "svelte";
    import { Camera } from "./Camera.svelte";
    import { CameraOrbit } from "./CameraOrbit.svelte";
import { GpuRunner } from "./GpuRunner.svelte";
    import { Draggable } from "@vaie/hui";
    import ControlKeys from "./ControlKeys.svelte";
    import { PI } from "./math";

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


class Primitive {
    readonly id = crypto.randomUUID();
    readonly label: string = $state()!;

    constructor({
        label,
    }: {
        label: string,
    }) {
        this.label = label;
    }
}

const primitives = $state<Primitive[]>([]);
</script>

<main>
    <!-- <textarea></textarea> -->
    <primitive-list>
        {#each primitives as primitive (primitive.id)}
            <primitive-list-item>
                {primitive.label}
            </primitive-list-item>
        {/each}
    </primitive-list>

    <ControlKeys bind:shift />

    <canvas-container>
        <Draggable
            onDown={({ button, pointerEvent }) => {
                if (button !== 1) return;

                canvas?.requestPointerLock();
            }}

            onDrag={async ({ movement, button, pointerEvent }) => {
                if (button !== 1) return;
            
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
                        orbit.radius *= 2 ** (event.deltaY * 0.001);
                    }}
                ></canvas>
            {/snippet}
        </Draggable>

        <camera-controls>
            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI * 0.5;
            }}>+X</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI * 1.5;
            }}>-X</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = PI;
            }}>+Y</button>

            <button onclick={() => {
                orbit.lat = 0;
                orbit.long = 0;
            }}>-Y</button>

            <button onclick={() => {
                orbit.lat = PI * 0.5;
                orbit.long = 0;
            }}>+Z</button>

            <button onclick={() => {
                orbit.lat = PI * -0.5;
                orbit.long = 0;
            }}>-Z</button>
        </camera-controls>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: calc(max(100vw, 40em));

    background: radial-gradient(
        oklch(0.8 0.05 230),
        oklch(0.6 0.09 290)
    );
    height: 100vh;
    overflow: hidden;
    padding: 2em;
    gap: 2em;
    
    display: flex;
    align-items: stretch;
}

primitive-list {
    flex-basis: 0;
    flex-grow: 1;
    flex-shrink: 1;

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
    background: oklch(0.25 0.01 350 / 0.2);
    touch-action: none;
}

camera-controls {
    display: flex;
}
</style>
