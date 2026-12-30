import type { Vec3 } from "wgpu-matrix";
import { PI } from "#lib/math.ts";
import { SvelteMap } from "svelte/reactivity";
import { sampleClosedBspline } from "./sampleClosedBspline";
import type { Silhouette } from "./Silhouette.svelte";


export class Bspline {
    // coords in screen space
    points = $state.raw<Vec3[]>()!;
    readonly samples = $derived(sampleClosedBspline(this.points));

    constructor(points: Vec3[]) {
        this.points = points;
    }
}

export const orthoViews = {
    facingPosX: {
        label: "+x",
        lat: 0,
        long: PI * 0.5,
    },
    
    facingNegX: {
        label: "-x",
        lat: 0,
        long: PI * 1.5,
    },

    facingPosY: {
        label: "+y",
        lat: 0,
        long: 0,
    },

    facingNegY: {
        label: "-y",
        lat: 0,
        long: PI,
    },

    facingPosZ: {
        label: "+z",
        lat: PI * -0.5,
        long: 0,
    },

    facingNegZ: {
        label: "-z",
        lat: PI * 0.5,
        long: 0,
    },
};

export type OrthoView = typeof orthoViews[keyof typeof orthoViews];

export class Polyblob {
    readonly id: string;
    readonly views = new SvelteMap<OrthoView, Bspline | Silhouette>();

    label: string = $state()!;

    constructor({
        id,
        label,
    }: {
        id: string,
        label: string,
    }) {
        this.id = id;
        this.label = label;
    }
}
