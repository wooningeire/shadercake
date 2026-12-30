import { Camera } from "../camera/Camera.svelte";
import { CameraOrbit } from "../camera/CameraOrbit.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";
import { SketchProjection } from "./sketchOutline";
import type { SilhouetteInput } from "./SilhouetteInput.svelte";


export class OrbitCanvasState {
    input = $state.raw<SilhouetteInput | null>(null);
    canvas = $state<HTMLCanvasElement | null>(null);
    currentOrthoView = $state.raw<OrthoView | null>(null);
    sketchPreviewStrip = $state.raw<Float32Array | null>(null);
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
