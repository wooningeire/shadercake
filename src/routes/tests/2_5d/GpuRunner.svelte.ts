import type { Camera } from "./Camera.svelte";
import { GpuAxesRenderManager } from "./GpuAxesRenderManager.svelte";
import { GpuUniformsManager } from "./GpuUniformsManager.svelte";
import { GpuBsplineRenderManager } from "./GpuBsplineRenderManager.svelte";
import { GpuMeshRenderManager } from "./GpuMeshRenderManager.svelte";
import type { MeshStrip } from "./polyblob/createMeshFromViews";

export class GpuRunner {
    private readonly canvas: HTMLCanvasElement;
    private readonly device: GPUDevice;
    private readonly context: GPUCanvasContext;
    private readonly depthTexture: GPUTexture;

    private readonly uniformsManager: GpuUniformsManager;
    private readonly axesRenderManager: GpuAxesRenderManager;
    private readonly bsplineRenderManager: GpuBsplineRenderManager;
    private readonly meshRenderManager: GpuMeshRenderManager;
    private readonly sketchPreviewRenderManager: GpuBsplineRenderManager;

    private constructor({
        canvas,
        device,
        context,
        depthTexture,
        uniformsManager,
        axesRenderManager,
        bsplineRenderManager,
        meshRenderManager,
        sketchPreviewRenderManager,
    }: {
        canvas: HTMLCanvasElement,
        device: GPUDevice,
        context: GPUCanvasContext,
        depthTexture: GPUTexture,
        uniformsManager: GpuUniformsManager,
        axesRenderManager: GpuAxesRenderManager,
        bsplineRenderManager: GpuBsplineRenderManager,
        meshRenderManager: GpuMeshRenderManager,
        sketchPreviewRenderManager: GpuBsplineRenderManager,
    }) {
        this.canvas = canvas;
        this.device = device;
        this.context = context;
        this.depthTexture = depthTexture;
        this.uniformsManager = uniformsManager;
        this.axesRenderManager = axesRenderManager;
        this.bsplineRenderManager = bsplineRenderManager;
        this.meshRenderManager = meshRenderManager;
        this.sketchPreviewRenderManager = sketchPreviewRenderManager;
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

        const depthFormat = "depth32float";
        const depthTexture = device.createTexture({
            size: [canvas.width, canvas.height],
            format: depthFormat,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });


        const uniformsManager = new GpuUniformsManager({
            device,
        });

        const axesRenderManager = new GpuAxesRenderManager({
            device,
            format,
            depthFormat,
            uniformsManager,
        });

        const bsplineRenderManager = new GpuBsplineRenderManager({
            device,
            format,
            depthFormat,
            uniformsManager,
        });

        const meshRenderManager = new GpuMeshRenderManager({
            device,
            format,
            depthFormat,
            uniformsManager,
        });

        const sketchPreviewRenderManager = new GpuBsplineRenderManager({
            device,
            format,
            depthFormat,
            uniformsManager,
            isScreenOverlay: true,
        });

        return new GpuRunner({
            canvas,
            device,
            context,
            depthTexture,
            uniformsManager,
            axesRenderManager,
            bsplineRenderManager,
            meshRenderManager,
            sketchPreviewRenderManager,
        });
    }

    draw({
        camera,
        bsplineStrips,
        meshStrips,
        sketchPreviewStrip,
    }: {
        camera: Camera,
        bsplineStrips: Float32Array[],
        meshStrips: MeshStrip[],
        sketchPreviewStrip: Float32Array | null,
    }) {
        const depthTextureView = this.depthTexture.createView({
            label: "depth view",
        });


        const commandEncoder = this.device.createCommandEncoder({
            label: "command encoder",
        });

        const view = this.context.getCurrentTexture().createView({
            label: "view",
        })

        this.uniformsManager.writeCamera(camera);

        const renderPassEncoder = commandEncoder.beginRenderPass({
            label: "render pass",
            colorAttachments: [
                {
                    clearValue: {r: 0, g: 0, b: 0, a: 0},
                    loadOp: "clear",
                    storeOp: "store",
                    view,
                },
            ],

            depthStencilAttachment: {
                depthClearValue: 1,
                depthLoadOp: "clear",
                depthStoreOp: "store",
                view: depthTextureView,
            },
        });
        

        // this.blobSdfRenderManager.draw({
        //     renderPassEncoder,
        // });

        this.axesRenderManager.draw({
            renderPassEncoder,
        });

        this.bsplineRenderManager.draw({
            renderPassEncoder,
            strips: bsplineStrips,
        });

        this.meshRenderManager.draw({
            renderPassEncoder,
            strips: meshStrips,
        });

        if (sketchPreviewStrip !== null) {
            this.sketchPreviewRenderManager.draw({
                renderPassEncoder,
                strips: [sketchPreviewStrip],
            });
        }

        renderPassEncoder.end();

        this.device.queue.submit([commandEncoder.finish()]);
    }


    destroy() {
        this.uniformsManager.destroy();
        this.axesRenderManager.destroy();
        this.bsplineRenderManager.destroy();
        this.meshRenderManager.destroy();
        this.sketchPreviewRenderManager.destroy();

        this.context.unconfigure();
        this.device.destroy();
    }
}
