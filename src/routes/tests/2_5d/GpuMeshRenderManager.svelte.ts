import shaderSrc from "./mesh.wgsl?raw";
import type { GpuUniformsManager } from "./GpuUniformsManager.svelte";
import type { MeshStrip } from "./polyblob/createMeshFromViews";

const N_BYTES_PER_VERTEX = 3 * Float32Array.BYTES_PER_ELEMENT;


export class GpuMeshRenderManager {
    private readonly device: GPUDevice;
    private readonly bindGroup: GPUBindGroup;
    private readonly renderPipeline: GPURenderPipeline;
    private vertexBuffer: GPUBuffer | null = null;
    private normalsBuffer: GPUBuffer | null = null;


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
        this.device = device;

        const bindGroupLayout = device.createBindGroupLayout({
            label: "mesh bind group layout",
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
            label: "mesh bind group",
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
            label: "mesh shader",
            code: shaderSrc,
        });

        const renderPipelineLayout = device.createPipelineLayout({
            label: "mesh render pipeline layout",
            bindGroupLayouts: [bindGroupLayout],
        });

        const renderPipeline = device.createRenderPipeline({
            label: "mesh render pipeline",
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
                        arrayStride: N_BYTES_PER_VERTEX,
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
                        arrayStride: N_BYTES_PER_VERTEX,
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
                depthWriteEnabled: true,
                depthCompare: "less-equal",
                format: depthFormat,
            },
        });
        this.renderPipeline = renderPipeline;
    }


    private resizeIfLarger(strips: readonly MeshStrip[]) {
        let nRequiredBytes = 0;
        for (const { vertices } of strips) {
            nRequiredBytes += vertices.byteLength;
        }


        if (nRequiredBytes === 0 || (this.vertexBuffer !== null && this.vertexBuffer.size >= nRequiredBytes)) {
            return;
        }

        this.vertexBuffer?.destroy();
        this.vertexBuffer = this.device.createBuffer({
            label: "mesh vertices",
            size: nRequiredBytes,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });

        this.normalsBuffer?.destroy();
        this.normalsBuffer = this.device.createBuffer({
            label: "mesh normals",
            size: nRequiredBytes,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
    }


    draw({
        renderPassEncoder,
        strips,
    }: {
        renderPassEncoder: GPURenderPassEncoder,
        strips: MeshStrip[],
    }) {
        this.resizeIfLarger(strips);
        const { vertexBuffer, normalsBuffer } = this;
        if (!vertexBuffer || !normalsBuffer) {
            return;
        }

        renderPassEncoder.setBindGroup(0, this.bindGroup);
        renderPassEncoder.setVertexBuffer(0, vertexBuffer);
        renderPassEncoder.setVertexBuffer(1, normalsBuffer);
        renderPassEncoder.setPipeline(this.renderPipeline);

        let stripStartVertexIndex = 0;
        for (const { vertices, normals } of strips) {
            if (vertices.length === 0) {
                continue;
            }

            const nVerticesInSegment = vertices.byteLength / N_BYTES_PER_VERTEX;
            const bufferOffset = stripStartVertexIndex * N_BYTES_PER_VERTEX;

            this.device.queue.writeBuffer(vertexBuffer, bufferOffset, vertices);
            this.device.queue.writeBuffer(normalsBuffer, bufferOffset, normals);

            renderPassEncoder.draw(nVerticesInSegment, 1, stripStartVertexIndex);

            stripStartVertexIndex += nVerticesInSegment;
        }
    }

    destroy() {
        this.vertexBuffer?.destroy();
        this.normalsBuffer?.destroy();
    }
}
