import { Camera } from "../camera/Camera.svelte";
import { CameraOrbit } from "../camera/CameraOrbit.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";
import { SketchProjection } from "./sketchOutline";


export class OrbitCanvasState {
    canvas = $state<HTMLCanvasElement | null>(null);
    currentOrthoView = $state.raw<OrthoView | null>(null);
    readonly ortho = $derived(this.currentOrthoView !== null);

    readonly orbit = new CameraOrbit();
    readonly camera = new Camera({
        controlScheme: this.orbit,
        screenDims: {
            width: () => this.canvas?.width ?? 1,
            height: () => this.canvas?.height ?? 1,
        },
    });

    readonly projection = $derived(SketchProjection.fromCamera(this.camera));
}
