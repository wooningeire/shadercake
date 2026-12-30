import { Polyblob } from "./polyblob/Polyblob.svelte";

export class Store {
    selectedPolyblob = $state<Polyblob | null>(null);
}

export const store = new Store();