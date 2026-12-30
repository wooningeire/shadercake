import shaderSrc from "./mesh.wgsl?raw";
import type { GpuUniformsManager } from "../uniforms/GpuUniformsManager.svelte";
import type { MeshStrip } from "../polyblob/createMeshFromViews";

const N_BYTES_PER_VERTEX = 3 * Float32Array.BYTES_PER_ELEMENT;


export class GpuMeshRenderManager {
    private readonly device: GPUDevice;
    private readonly bindGroupLayout: GPUBindGroupLayout;
    private bindGroup: GPUBindGroup = $state()!;
    private readonly renderPipeline: GPURenderPipeline;
    private vertexBuffer: GPUBuffer | null = null;
    private normalsBuffer: GPUBuffer | null = null;

    private readonly uniformsManager: GpuUniformsManager;
    private readonly matcapSampler: GPUSampler;


    constructor({
        device,
        format,
        depthFormat,
        uniformsManager,
        matcapSampler,
        matcapTextureView,
    }: {
        device: GPUDevice,
        format: GPUTextureFormat,
        depthFormat: GPUTextureFormat,
        uniformsManager: GpuUniformsManager,
        matcapSampler: GPUSampler,
        matcapTextureView: GPUTextureView,
    }) {
        this.device = device;
        this.uniformsManager = uniformsManager;
        this.matcapSampler = matcapSampler;

        const bindGroupLayout = device.createBindGroupLayout({
            label: "mesh bind group layout",
            entries: [
                {
                    binding: 0,
                    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                    buffer: {
                        type: "uniform",
                    },
                },

                {
                    binding: 1,
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: {
                        type: "filtering",
                    },
                },

                {
                    binding: 2,
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: {
                        sampleType: "float",
                    },
                },
            ],
        });
        this.bindGroupLayout = bindGroupLayout;

        const bindGroup = device.createBindGroup({
            label: "mesh bind group",
            layout: bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: uniformsManager.uniformsBuffer,
                },

                {
                    binding: 1,
                    resource: matcapSampler,
                },

                {
                    binding: 2,
                    resource: matcapTextureView,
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

    updateMatcap({
        matcapTextureView,
    }: {
        matcapTextureView: GPUTextureView,
    }) {
        
        this.bindGroup = this.device.createBindGroup({
            label: "mesh bind group",
            layout: this.bindGroupLayout,
            entries: [
                {
                    binding: 0,
                    resource: this.uniformsManager.uniformsBuffer,
                },

                {
                    binding: 1,
                    resource: this.matcapSampler,
                },

                {
                    binding: 2,
                    resource: matcapTextureView,
                },
            ],
        });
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
