<script lang="ts">
    import { orthoViews, type Polyblob } from "./Polyblob.svelte";
    import PolyblobViewListItem from "./PolyblobViewListItem.svelte";

let {
    polyblob,
}: {
    polyblob: Polyblob,
} = $props();
</script>


<primitive-list-item>
    <contour-label>{polyblob.label}</contour-label>

    <primitive-view-list>
        {#each Object.values(orthoViews) as orthoView (orthoView)}
            <PolyblobViewListItem
                {polyblob}
                {orthoView}
            />
        {/each}
    </primitive-view-list>
</primitive-list-item>

<style lang="scss">
primitive-list-item {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.5em;
}

primitive-view-list {
    display: flex;
    flex-direction: column;
    align-items: stretch;
}
</style>