import { Camera } from "../camera/Camera.svelte";
import { CameraOrbit } from "../camera/CameraOrbit.svelte";
import type { OrthoView } from "../polyblob/Polyblob.svelte";
import { type SketchPoint, SketchProjection } from "./sketchOutline";
import type { Silhouette, SilhouetteEdit } from "../polyblob/Silhouette.svelte";


export type CommitOutlineHandler = (silhouette: Silhouette) => void;

export class ActiveOutline {
    constructor(
        readonly pointerId: number,
        readonly canvas: HTMLCanvasElement,
        readonly points: SketchPoint[],
        readonly commit: CommitOutlineHandler,
        readonly edit: SilhouetteEdit | null,
    ) {}
}


export class OrbitCanvasState {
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
