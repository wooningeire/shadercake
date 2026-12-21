import { Camera } from "../Camera.svelte";
import { CameraOrbit } from "../CameraOrbit.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";

export class OrbitCanvasState {
    canvas = $state<HTMLCanvasElement | null>(null);
    currentOrthoView = $state<OrthoView | null>(null);
    readonly ortho = $derived(this.currentOrthoView !== null);

    readonly orbit = new CameraOrbit();
    readonly camera = new Camera({
        controlScheme: this.orbit,
        screenDims: {
            width: () => this.canvas?.width ?? 1,
            height: () => this.canvas?.height ?? 1,
        },
    });
}