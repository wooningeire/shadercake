import { GpuControlPointsRenderManager } from "#lib/vector-brush/GpuControlPointsRenderManager.ts";

export const depthFormat = "depth32float";


export class GpuViewport {
    readonly controlPoints: GpuControlPointsRenderManager;
    readonly depthTexture: GPUTexture;

    constructor(
        readonly context: GPUCanvasContext,
        device: GPUDevice,
        format: GPUTextureFormat,
        canvas: HTMLCanvasElement,
    ) {
        context.configure({
            device,
            format,
            alphaMode: "premultiplied",
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
        });

        this.depthTexture = device.createTexture({
            label: "depth texture",
            size: [canvas.width, canvas.height],
            format: depthFormat,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });

        this.controlPoints = new GpuControlPointsRenderManager(device, format, canvas.width, canvas.height);
    }

    destroy() {
        this.controlPoints.destroy();
        this.depthTexture.destroy();
        this.context.unconfigure();
    }
}
