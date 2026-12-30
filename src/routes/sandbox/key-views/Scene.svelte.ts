import { vec3 } from "wgpu-matrix";
import { SvelteMap } from "svelte/reactivity";
import type { CameraOrbit } from "./camera/CameraOrbit.svelte";
import { orthoViews, type Polyblob } from "./polyblob/Polyblob.svelte";
import { createBsplineTriangleStrip } from "./polyblob/createBsplineTriangleStrip";
import {
    createBasisMeshesFromReferenceViews,
    findLoftSections,
    type ReferenceViewCurve,
    type MeshStrip,
} from "./polyblob/createMeshFromViews";
import {
    createMeshBlend,
    createMeshesByAxis,
    type MeshesByAxis,
} from "./polyblob/meshesByAxis";


class MesherInputs {
    readonly referenceViewCurves: ReferenceViewCurve[][] = [];
    readonly axisMeshSets: MeshesByAxis[] = [];

    constructor(polyblobs: Iterable<Polyblob>) {
        for (const polyblob of polyblobs) {
            const negXPoints = polyblob.views.get(orthoViews.facingNegX)?.samples;
            const negYPoints = polyblob.views.get(orthoViews.facingNegY)?.samples;

            if (polyblob.views.has(orthoViews.facingNegZ)) {
                const meshesByAxis = createMeshesByAxis(polyblob.views);
                if (meshesByAxis !== null) {
                    this.axisMeshSets.push(meshesByAxis);
                }
            } else if (negXPoints && negYPoints) {
                this.referenceViewCurves.push(findLoftSections(negXPoints, negYPoints));
            }
        }
    }
}


export class Scene {
    readonly polyblobs = new SvelteMap<string, Polyblob>();
    private readonly mesherInputs = $derived(new MesherInputs(this.polyblobs.values()));

    readonly bsplineStrips = $derived.by(() => {
        const strips: Float32Array[] = [];

        for (const polyblob of this.polyblobs.values()) {
            for (const [orthoView, spline] of polyblob.views) {
                strips.push(createBsplineTriangleStrip(spline.samples, orthoView));
            }
        }

        return strips;
    });


    meshStrips(orbit: CameraOrbit) {
        const strips: MeshStrip[] = [];
        const turnFromFront = orbit.long - orthoViews.facingNegY.long;
        const sideViewFac = Math.sin(turnFromFront) ** 2;

        for (const curve of this.mesherInputs.referenceViewCurves) {
            for (const strip of createBasisMeshesFromReferenceViews(curve, sideViewFac)) {
                strips.push(strip);
            }
        }


        if (this.mesherInputs.axisMeshSets.length > 0) {
            const cameraForward = vec3.transformMat4([0, 0, -1], orbit.orientation);

            for (const meshesByAxis of this.mesherInputs.axisMeshSets) {
                for (const strip of createMeshBlend(meshesByAxis, cameraForward)) {
                    strips.push(strip);
                }
            }
        }

        return strips;
    }
}
