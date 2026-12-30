import { onMount } from "svelte";
import type { DrawingState } from "./DrawingState.svelte";
import tipSrc from "./abominable_snowman.png";
import grainSrc from "./tex9.png";
import { BrushInput } from "./BrushInput";
import { GpuBrushRenderManager } from "./brush-render/GpuBrushRenderManager";
import { loadBrushTexture } from "./brush-textures/loadBrushTexture";
import { GpuControlPointsRenderManager } from "#lib/vector-brush/GpuControlPointsRenderManager.ts";


export class GpuRunner {
    private readonly input: BrushInput;

    private constructor(
        canvas: HTMLCanvasElement,
        private readonly device: GPUDevice,
        private readonly context: GPUCanvasContext,
        private readonly controls: GpuControlPointsRenderManager,
        private readonly brush: GpuBrushRenderManager,
        drawing: DrawingState,
    ) {
        this.input = new BrushInput(canvas, context, controls, brush, drawing);
    }


    static mount(drawing: DrawingState, getCanvas: () => HTMLCanvasElement | null) {
        let runner = $state.raw<GpuRunner | null>(null);

        $effect(() => {
            runner?.input.showSelection();
        });


        onMount(() => {
            const controller = new AbortController();
            const canvas = getCanvas();

            if (canvas !== null) {
                GpuRunner.create(canvas, drawing, controller.signal).then(created => {
                    runner = created;
                    runner?.input.listenForStrokes(controller.signal);
                });
            }

            return () => {
                controller.abort();
                runner?.destroy();
            };
        });
    }


    private static async create(canvas: HTMLCanvasElement, drawing: DrawingState, signal: AbortSignal) {
        const adapter = await navigator.gpu?.requestAdapter();
        const context = canvas.getContext("webgpu");

        if (!adapter || context === null || signal.aborted) {
            return null;
        }

        const device = await adapter.requestDevice();

        try {
            const brushTexture = await loadBrushTexture({
                device,
                signal,
                src: tipSrc,
            });
            const grainTexture = await loadBrushTexture({
                device,
                signal,
                src: grainSrc,
            });

            return GpuRunner.configure(canvas, drawing, device, context, brushTexture, grainTexture);
        } catch (error) {
            device.destroy();
            throw error;
        }
    }


    private static configure(
        canvas: HTMLCanvasElement,
        drawing: DrawingState,
        device: GPUDevice,
        context: GPUCanvasContext,
        brushTexture: GPUTexture,
        grainTexture: GPUTexture,
    ) {
        const format = navigator.gpu.getPreferredCanvasFormat();
        const controls = new GpuControlPointsRenderManager(device, format, canvas.width, canvas.height);

        const brush = new GpuBrushRenderManager(
            device,
            format,
            brushTexture,
            grainTexture,
            canvas.width,
            canvas.height,
            controls,
        );

        context.configure({
            device,
            format,
            alphaMode: "premultiplied",
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
        });

        return new GpuRunner(canvas, device, context, controls, brush, drawing);
    }


    destroy() {
        this.controls.destroy();
        this.brush.destroy();

        this.context.unconfigure();
        this.device.destroy();
    }
}
