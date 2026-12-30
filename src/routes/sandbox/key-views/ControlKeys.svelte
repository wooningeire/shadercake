<script lang="ts">
let {
    shift = $bindable(),
}: {
    shift: boolean,
} = $props();
</script>

<svelte:window
    onkeydown={event => {
        shift = event.shiftKey;
    }}

    onkeyup={event => {
        shift = event.shiftKey;
    }}
/>

