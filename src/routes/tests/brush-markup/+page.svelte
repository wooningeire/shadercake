<script lang="ts">

</script>

<main>
    <textarea></textarea>

    <canvas-container>
        <canvas
            width={800}
            height={800}
        ></canvas>
    </canvas-container>
</main>

<style lang="scss">
main {
    width: 100vw;
    height: 100vh;
    overflow: hidden;
    padding: 2em;
    gap: 2em;
    
    display: flex;
    align-items: stretch;
}

textarea {
    flex-grow: 1;
}

canvas-container {
    display: grid;

    place-items: center;
}

canvas {
    background: oklch(0.25 0.01 190 / 0.2);
}
</style>