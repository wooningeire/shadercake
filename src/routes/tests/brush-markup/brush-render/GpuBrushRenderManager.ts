import renderBrushModuleSrc from "./render_brush.wgsl?raw";

export class GpuBrushRenderManager {
    private readonly texture: GPUTexture;
    private readonly pipeline: GPURenderPipeline;
    private readonly bindGroup: GPUBindGroup;

    constructor({device, format, texture}: {
        device: GPUDevice,
        format: GPUTextureFormat,
        texture: GPUTexture,
    }) {
        this.texture = texture;

        const module = device.createShaderModule({
            label: "render brush module",
            code: renderBrushModuleSrc,
        });
        this.pipeline = device.createRenderPipeline({
            label: "render brush pipeline",
            layout: "auto",
            vertex: {
                module,
                entryPoint: "vert",
            },
            fragment: {
                module,
                entryPoint: "frag",
                targets: [{format}],
            },
        });

        const sampler = device.createSampler({
            minFilter: "linear",
            magFilter: "linear",
        });
        this.bindGroup = device.createBindGroup({
            layout: this.pipeline.getBindGroupLayout(0),
            entries: [
                {
                    binding: 0,
                    resource: sampler,
                },
                {
                    binding: 1,
                    resource: texture.createView(),
                },
            ],
        });
    }


    draw({renderPassEncoder, canvasWidth, canvasHeight}: {
        renderPassEncoder: GPURenderPassEncoder,
        canvasWidth: number,
        canvasHeight: number,
    }) {
        const scale = Math.min(1, canvasWidth / this.texture.width, canvasHeight / this.texture.height);
        const width = this.texture.width * scale;
        const height = this.texture.height * scale;
        renderPassEncoder.setViewport(
            (canvasWidth - width) / 2,
            (canvasHeight - height) / 2,
            width,
            height,
            0,
            1,
        );
        renderPassEncoder.setPipeline(this.pipeline);
        renderPassEncoder.setBindGroup(0, this.bindGroup);
        renderPassEncoder.draw(3);
    }


    destroy() {
        this.texture.destroy();
    }
}
