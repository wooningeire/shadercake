import { onMount } from "svelte";
import type { Camera } from "./Camera.svelte";
import { RenderManager } from "./RenderManager.svelte";

export class GpuRunner {
    private readonly canvas: HTMLCanvasElement;
    private readonly device: GPUDevice;
    private readonly context: GPUCanvasContext;
    private readonly depthTexture: GPUTexture;

    private readonly renderManager: RenderManager;

    private constructor({
        canvas,
        device,
        context,
        depthTexture,
        renderManager,
    }: {
        canvas: HTMLCanvasElement,
        device: GPUDevice,
        context: GPUCanvasContext,
        depthTexture: GPUTexture,
        renderManager: RenderManager,
    }) {
        this.canvas = canvas;
        this.device = device;
        this.context = context;
        this.depthTexture = depthTexture;
        this.renderManager = renderManager;
    }


    static async create({
        canvas,
        signal,
    }: {
        canvas: HTMLCanvasElement,
        signal: AbortSignal,
    }) {
        const gpu = navigator.gpu;
        if (gpu === undefined) return null;

        const adapter = await gpu.requestAdapter();
        if (adapter === null || signal.aborted) return null;

        const context = canvas.getContext("webgpu");
        if (context === null) return null;

        const device = await adapter.requestDevice();
        const format = gpu.getPreferredCanvasFormat();

        context.configure({
            device,
            format,
            alphaMode: "premultiplied",
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
        });

        const depthTexture = device.createTexture({
            size: [canvas.width, canvas.height],
            format: "depth32float",
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });

        const renderManager = new RenderManager({
            device,
            context,
            format,
        });

        return new GpuRunner({
            canvas,
            device,
            context,
            depthTexture,
            renderManager,
        });
    }

    draw({
        camera,
    }: {
        camera: Camera,
    }) {
        this.renderManager.draw({
            camera,
            depthTextureView: this.depthTexture.createView({
                label: "depth view",
            }),
        });
    }


    destroy() {
        this.context.unconfigure();
        this.device.destroy();
    }
}
