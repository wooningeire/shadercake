import type { Camera } from "./Camera.svelte";
import shaderSrc from "./shader.wgsl?raw";

export class RenderManager {
    private readonly device: GPUDevice;
    private readonly context: GPUCanvasContext;

    private readonly verts: GPUBuffer;
    private readonly colors: GPUBuffer;
    private readonly uniforms: GPUBuffer;
    private readonly bindGroup: GPUBindGroup;
    private readonly renderPipeline: GPURenderPipeline;

    constructor({
        device,
        context,
        format,
    }: {
        device: GPUDevice,
        context: GPUCanvasContext,
        format: GPUTextureFormat,
    }) {
        this.device = device;
        this.context = context;

        const bindGroupLayout = device.createBindGroupLayout({
            label: "bind group layout",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX,
                    buffer: {
                        type: "uniform",
                    },
                },
            ],
        });

        const verts = device.createBuffer({
            label: "verts buffer",
            size: 72,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
        device.queue.writeBuffer(verts, 0, new Float32Array([
            -1, 0, 0,
            3, 0, 0,
            0, -1, 0,
            0, 3, 0,
            0, 0, -1,
            0, 0, 3,
        ]));
        this.verts = verts;

        const colors = device.createBuffer({
            label: "colors buffer",
            size: 72,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
        device.queue.writeBuffer(colors, 0, new Float32Array([
            1, 0.5, 0.5,
            1, 0.5, 0.5,
            0.5, 1, 0.5,
            0.5, 1, 0.5,
            0.5, 0.5, 1,
            0.5, 0.5, 1,
        ]));
        this.colors = colors;


        const uniforms = device.createBuffer({
            label: "uniforms buffer",
            size: 64,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        this.uniforms = uniforms;



        const bindGroup = device.createBindGroup({
            label: "bind group",
            layout: bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: uniforms,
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
                                format: "float32x3",
                            },
                        ],
                        arrayStride: 12,
                        stepMode: "vertex",
                    },

                    {
                        attributes: [
                            {
                                shaderLocation: 1,
                                offset: 0,
                                format: "float32x3",
                            },
                        ],
                        arrayStride: 12,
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
                topology: "line-list",
            },

            depthStencil: {
                depthWriteEnabled: true,
                depthCompare: "less",
                format: "depth32float",
            },
        });
        this.renderPipeline = renderPipeline;
    }

    draw({
        camera,
        depthTextureView,
    }: {
        camera: Camera,
        depthTextureView: GPUTextureView,
    }) {
        const commandEncoder = this.device.createCommandEncoder({
            label: "command encoder",
        });

        const view = this.context.getCurrentTexture().createView({
            label: "view",
        })

        this.device.queue.writeBuffer(this.uniforms, 0, camera.viewProjMat);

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

        renderPassEncoder.setBindGroup(0, this.bindGroup);
        renderPassEncoder.setVertexBuffer(0, this.verts);
        renderPassEncoder.setVertexBuffer(1, this.colors);
        renderPassEncoder.setPipeline(this.renderPipeline);
        renderPassEncoder.draw(6);
        renderPassEncoder.end();

        this.device.queue.submit([commandEncoder.finish()]);
    }

    destroy() {
        this.verts.destroy();
        this.uniforms.destroy();
    }
}