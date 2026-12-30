import shaderSrc from "./bspline.wgsl?raw";
import type { GpuUniformsManager } from "../uniforms/GpuUniformsManager.svelte";

const BYTES_PER_VERTEX = 3 * Float32Array.BYTES_PER_ELEMENT;


export class GpuBsplineRenderManager {
    private readonly device: GPUDevice;
    private readonly bindGroup: GPUBindGroup;
    private readonly renderPipeline: GPURenderPipeline;
    private vertexBuffer: GPUBuffer | null = null;


    constructor({
        device,
        format,
        depthFormat,
        uniformsManager,
        isScreenOverlay = false,
    }: {
        device: GPUDevice,
        format: GPUTextureFormat,
        depthFormat: GPUTextureFormat,
        uniformsManager: GpuUniformsManager,
        isScreenOverlay?: boolean,
    }) {
        this.device = device;

        const bindGroupLayout = device.createBindGroupLayout({
            label: "B-spline bind group layout",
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

        const bindGroup = device.createBindGroup({
            label: "B-spline bind group",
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
            label: "B-spline shader",
            code: shaderSrc,
        });

        const renderPipelineLayout = device.createPipelineLayout({
            label: "B-spline render pipeline layout",
            bindGroupLayouts: [bindGroupLayout],
        });

        const renderPipeline = device.createRenderPipeline({
            label: isScreenOverlay ? "sketch preview render pipeline" : "B-spline render pipeline",
            layout: renderPipelineLayout,

            vertex: {
                module,
                entryPoint: isScreenOverlay ? "vertScreenOverlay" : "vert",
                buffers: [
                    {
                        attributes: [
                            {
                                shaderLocation: 0,
                                offset: 0,
                                format: "float32x3",
                            },
                        ],
                        arrayStride: BYTES_PER_VERTEX,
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
                topology: "triangle-strip",
            },

            depthStencil: {
                depthWriteEnabled: !isScreenOverlay,
                // TODO always for isScreenOverlay? check
                depthCompare: isScreenOverlay ? "always" : "less-equal",
                format: depthFormat,
            },
        });
        this.renderPipeline = renderPipeline;
    }


    private resizeIfLarger(strips: Float32Array[]) {
        let nRequiredBytes = 0;
        for (const strip of strips) {
            nRequiredBytes += strip.byteLength;
        }


        if (nRequiredBytes === 0) return this.vertexBuffer;
        if (this.vertexBuffer !== null && this.vertexBuffer.size >= nRequiredBytes) return;
        
        
        this.vertexBuffer?.destroy();
        this.vertexBuffer = this.device.createBuffer({
            label: "B-spline vertices",
            size: nRequiredBytes,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
    }


    draw({
        renderPassEncoder,
        strips,
    }: {
        renderPassEncoder: GPURenderPassEncoder,
        strips: Float32Array[],
    }) {
        this.resizeIfLarger(strips);

        renderPassEncoder.setBindGroup(0, this.bindGroup);
        renderPassEncoder.setVertexBuffer(0, this.vertexBuffer);
        renderPassEncoder.setPipeline(this.renderPipeline);

        let stripStartVertexIndex = 0;
        for (const strip of strips) {
            if (strip.length === 0) continue;

            const nVerticesInSegment = strip.byteLength / BYTES_PER_VERTEX;
            this.device.queue.writeBuffer(this.vertexBuffer!, stripStartVertexIndex * BYTES_PER_VERTEX, strip);
            renderPassEncoder.draw(nVerticesInSegment, 1, stripStartVertexIndex);
            stripStartVertexIndex += nVerticesInSegment;
        }
    }

    destroy() {
        this.vertexBuffer?.destroy();
    }
}
