import shaderSrc from "./blobSdf.wgsl?raw";
import type { GpuUniformsManager } from "../uniforms/GpuUniformsManager.svelte";

export class GpuBlobSdfRenderManager {
    private readonly verts: GPUBuffer;
    private readonly bindGroup: GPUBindGroup;
    private readonly renderPipeline: GPURenderPipeline;


    constructor({
        device,
        format,
        depthFormat,
        uniformsManager,
    }: {
        device: GPUDevice,
        format: GPUTextureFormat,
        depthFormat: GPUTextureFormat,
        uniformsManager: GpuUniformsManager,
    }) {
        const bindGroupLayout = device.createBindGroupLayout({
            label: "bind group layout",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: {
                        type: "uniform",
                    },
                },
            ],
        });

        const verts = device.createBuffer({
            label: "verts buffer",
            size: 24,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
        device.queue.writeBuffer(verts, 0, new Float32Array([
            -1, -1,
            3, -1,
            -1, 3,
        ]));
        this.verts = verts;


        const bindGroup = device.createBindGroup({
            label: "bind group",
            layout: bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: uniformsManager.uniformsBuffer,
                },
            ],
        });
        this.bindGroup = bindGroup;

        const module = device.createShaderModule({
            label: "module",
            code: shaderSrc,
        });

        const renderPipelineLayout = device.createPipelineLayout({
            label: "render pipeline layout",
            bindGroupLayouts: [bindGroupLayout],
        });

        const renderPipeline = device.createRenderPipeline({
            label: "render pipeline",
            layout: renderPipelineLayout,

            vertex: {
                module,
                entryPoint: "vert",
                buffers: [
                    {
                        attributes: [
                            {
                                shaderLocation: 0,
                                offset: 0,
                                format: "float32x2",
                            },
                        ],
                        arrayStride: 8,
                        stepMode: "vertex",
                    },
                ],
            },

            fragment: {
                module,
                entryPoint: "frag",
                targets: [
                    {
                        format,
                    },
                ],
            },

            primitive: {
                topology: "triangle-list",
            },

            depthStencil: {
                depthWriteEnabled: true,
                depthCompare: "less",
                format: depthFormat,
            },
        });
        this.renderPipeline = renderPipeline;
    }


    draw({
        renderPassEncoder,
    }: {
        renderPassEncoder: GPURenderPassEncoder,
    }) {
        renderPassEncoder.setBindGroup(0, this.bindGroup);
        renderPassEncoder.setVertexBuffer(0, this.verts);
        renderPassEncoder.setPipeline(this.renderPipeline);
        renderPassEncoder.draw(3);
    }

    destroy() {
        this.verts.destroy();
    }
}
