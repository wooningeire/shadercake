import type { Camera } from "./camera/Camera.svelte";
import { GpuAxesRenderManager } from "./axes/GpuAxesRenderManager.svelte";
import { GpuUniformsManager } from "./uniforms/GpuUniformsManager.svelte";
import { GpuBsplineRenderManager } from "./bspline/GpuBsplineRenderManager.svelte";
import { GpuMeshRenderManager } from "./mesh/GpuMeshRenderManager.svelte";
import type { MeshStrip } from "./polyblob/createMeshFromViews";
import matcapSrc from "#lib/assets/matcap-test.png";
import { GpuViewport, depthFormat } from "./viewport/GpuViewport";


export class GpuRunner {
    private constructor(
        private readonly device: GPUDevice,
        private readonly format: GPUTextureFormat,
        private readonly uniformsManager: GpuUniformsManager,
        private readonly axesRenderManager: GpuAxesRenderManager,
        private readonly bsplineRenderManager: GpuBsplineRenderManager,
        private readonly meshRenderManager: GpuMeshRenderManager,
        private readonly sketchPreviewRenderManager: GpuBsplineRenderManager,
    ) {}


    viewport(canvas: HTMLCanvasElement) {
        const context = canvas.getContext("webgpu");
        if (!context) {
            return null;
        }

        return new GpuViewport(context, this.device, this.format, canvas);
    }

    static async create(signal: AbortSignal) {
        const gpu = navigator.gpu;
        if (gpu === undefined) return null;

        const adapter = await gpu.requestAdapter();
        if (adapter === null || signal.aborted) return null;

        const device = await adapter.requestDevice();
        if (signal.aborted) {
            device.destroy();
            return null;
        }

        const format = gpu.getPreferredCanvasFormat();
        let matcapTexture = device.createTexture({
            label: "matcap texture",
            size: [1, 1],
            format: "rgba8unorm",
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        });
        fetch(matcapSrc)
            .then(async response => {
                const blob = await response.blob();
                const bitmap = await createImageBitmap(blob);

                if (signal.aborted) {
                    bitmap.close();
                    return;
                }

                matcapTexture.destroy();
                matcapTexture = device.createTexture({
                    label: "matcap texture",
                    size: [512, 512],
                    format: "rgba8unorm",
                    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
                });

                device.queue.copyExternalImageToTexture(
                    {source: bitmap},
                    {texture: matcapTexture, premultipliedAlpha: true},
                    [512, 512],
                );

                bitmap.close();
                meshRenderManager.updateMatcap({
                    matcapTextureView: matcapTexture.createView(),
                })
            });
        device.queue.writeTexture({texture: matcapTexture}, new Uint8Array([127, 191, 255, 255]), {}, [1, 1]);

        const matcapSampler = device.createSampler({
            label: "matcap sampler",
            minFilter: "nearest",
            magFilter: "linear",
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
            matcapSampler,
            matcapTextureView: matcapTexture.createView(),
        });

        const sketchPreviewRenderManager = new GpuBsplineRenderManager({
            device,
            format,
            depthFormat,
            uniformsManager,
            isScreenOverlay: true,
        });


        return new GpuRunner(
            device,
            format,
            uniformsManager,
            axesRenderManager,
            bsplineRenderManager,
            meshRenderManager,
            sketchPreviewRenderManager,
        );
    }

    draw(
        viewport: GpuViewport,
        camera: Camera,
        bsplineStrips: Float32Array[],
        meshStrips: MeshStrip[],
        sketchPreviewStrip: Float32Array | null,
    ) {
        const depthTextureView = viewport.depthTexture.createView({
            label: "depth view",
        });


        const commandEncoder = this.device.createCommandEncoder({
            label: "command encoder",
        });

        const output = viewport.context.getCurrentTexture();
        const view = output.createView({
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

        viewport.controlPoints.draw(commandEncoder, output);

        this.device.queue.submit([commandEncoder.finish()]);
    }


    destroy() {
        this.uniformsManager.destroy();
        this.axesRenderManager.destroy();
        this.bsplineRenderManager.destroy();
        this.meshRenderManager.destroy();
        this.sketchPreviewRenderManager.destroy();

        this.device.destroy();
    }
}
