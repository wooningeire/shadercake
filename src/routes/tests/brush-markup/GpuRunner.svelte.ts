import { onMount } from "svelte";
import { GpuBrushRenderManager } from "./brush-render/GpuBrushRenderManager";
import { loadBrushTexture } from "./brush-textures/loadBrushTexture";

type GpuRunnerOptions = {
    canvas: HTMLCanvasElement,
    device: GPUDevice,
    context: GPUCanvasContext,
    brushRenderManager: GpuBrushRenderManager,
};


export class GpuRunner {
    private readonly canvas: HTMLCanvasElement;
    private readonly device: GPUDevice;
    private readonly context: GPUCanvasContext;
    private readonly brushRenderManager: GpuBrushRenderManager;

    private constructor({canvas, device, context, brushRenderManager}: GpuRunnerOptions) {
        this.canvas = canvas;
        this.device = device;
        this.context = context;
        this.brushRenderManager = brushRenderManager;
    }


    static mount({getCanvas}: {
        getCanvas: () => HTMLCanvasElement | null,
    }) {
        onMount(() => {
            const canvas = getCanvas();
            if (canvas === null) return;

            const abortController = new AbortController();
            const {signal} = abortController;
            let runner: GpuRunner | null = null;

            const initialize = async () => {
                const gpu = navigator.gpu;
                if (gpu === undefined) return;

                const adapter = await gpu.requestAdapter();
                if (adapter === null || signal.aborted) return;

                const context = canvas.getContext("webgpu");
                if (context === null) return;

                const device = await adapter.requestDevice();
                try {
                    const texture = await loadBrushTexture({device, signal});
                    const format = gpu.getPreferredCanvasFormat();
                    const brushRenderManager = new GpuBrushRenderManager({device, format, texture});

                    context.configure({
                        device,
                        format,
                        alphaMode: "premultiplied",
                    });

                    runner = new GpuRunner({canvas, device, context, brushRenderManager});
                    runner.draw();
                } catch (error) {
                    if (runner === null) {
                        device.destroy();
                    } else {
                        runner.destroy();
                        runner = null;
                    }
                    throw error;
                }
            };

            void initialize().catch(error => {
                if (!signal.aborted) console.error("Failed to draw the brush texture.", error);
            });

            return () => {
                abortController.abort();
                runner?.destroy();
            };
        });
    }


    draw() {
        const commandEncoder = this.device.createCommandEncoder();
        const renderPassEncoder = commandEncoder.beginRenderPass({
            label: "brush render pass",
            colorAttachments: [
                {
                    view: this.context.getCurrentTexture().createView(),
                    clearValue: [0, 0, 0, 0],
                    loadOp: "clear",
                    storeOp: "store",
                },
            ],
        });

        this.brushRenderManager.draw({
            renderPassEncoder,
            canvasWidth: this.canvas.width,
            canvasHeight: this.canvas.height,
        });
        renderPassEncoder.end();

        this.device.queue.submit([commandEncoder.finish()]);
    }


    destroy() {
        this.brushRenderManager.destroy();
        this.context.unconfigure();
        this.device.destroy();
    }
}
