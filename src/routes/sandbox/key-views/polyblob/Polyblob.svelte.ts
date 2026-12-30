import { PI } from "#lib/math.ts";
import { SvelteMap } from "svelte/reactivity";
import type { Silhouette } from "./Silhouette.svelte";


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
    readonly views = new SvelteMap<OrthoView, Silhouette>();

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
