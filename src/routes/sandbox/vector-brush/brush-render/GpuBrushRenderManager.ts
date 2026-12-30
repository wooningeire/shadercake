import { GpuControlPointsRenderManager } from "#lib/vector-brush/GpuControlPointsRenderManager.ts";
import type { BrushDab } from "#lib/vector-brush/StrokeDraw.ts";
import compositeBrushModuleSrc from "./composite_brush.wgsl?raw";
import renderBrushModuleSrc from "./render_brush.wgsl?raw";

const dabFloatCount = 6;
const dabStride = dabFloatCount * Float32Array.BYTES_PER_ELEMENT;


export class GpuBrushRenderManager {
    private readonly activeStrokeTexture: GPUTexture;
    private readonly commitedStrokesTexture: GPUTexture;
    private readonly dabPipeline: GPURenderPipeline;
    private readonly dabBindGroup: GPUBindGroup;
    private readonly compositePipeline: GPURenderPipeline;
    private readonly compositeBindGroup: GPUBindGroup;
    private dabBuffer: GPUBuffer | null = null;

    constructor(
        private readonly device: GPUDevice,
        format: GPUTextureFormat,
        private readonly brushTexture: GPUTexture,
        private readonly grainTexture: GPUTexture,
        width: number,
        height: number,
        private readonly controlPointsRenderManager: GpuControlPointsRenderManager,
    ) {
        const size = {width, height};
        this.activeStrokeTexture = device.createTexture({
            label: "active stroke",
            size,
            format,
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
        });
        this.commitedStrokesTexture = device.createTexture({
            label: "committed strokes",
            size,
            format,
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });

        const dabModule = device.createShaderModule({code: renderBrushModuleSrc});
        this.dabPipeline = device.createRenderPipeline({
            label: "render brush dabs",
            layout: "auto",
            vertex: {
                module: dabModule,
                entryPoint: "vert",
                constants: {canvas_width: width, canvas_height: height},
                buffers: [{
                    arrayStride: dabStride,
                    stepMode: "instance",
                    attributes: [
                        {shaderLocation: 0, offset: 0, format: "float32x2"},
                        {shaderLocation: 1, offset: 8, format: "float32x2"},
                        {shaderLocation: 2, offset: 16, format: "float32"},
                        {shaderLocation: 3, offset: 20, format: "float32"},
                    ],
                }],
            },
            fragment: {
                module: dabModule,
                entryPoint: "frag",
                targets: [{
                    format,
                    blend: {
                        color: {srcFactor: "one", dstFactor: "one-minus-src-alpha"},
                        alpha: {srcFactor: "one", dstFactor: "one-minus-src-alpha"},
                    },
                }],
            },
            primitive: {topology: "triangle-strip"},
        });
        this.dabBindGroup = device.createBindGroup({
            layout: this.dabPipeline.getBindGroupLayout(0),
            entries: [
                {
                    binding: 0,
                    resource: device.createSampler({minFilter: "linear", magFilter: "linear"}),
                },
                {binding: 1, resource: brushTexture.createView()},
                {
                    binding: 2,
                    resource: device.createSampler({
                        minFilter: "linear",
                        magFilter: "linear",
                        addressModeU: "repeat",
                        addressModeV: "repeat",
                    }),
                },
                {binding: 3, resource: grainTexture.createView()},
            ],
        });

        const compositeModule = device.createShaderModule({code: compositeBrushModuleSrc});

        this.compositePipeline = device.createRenderPipeline({
            label: "composite brush stroke",
            layout: "auto",
            vertex: {module: compositeModule, entryPoint: "vert"},
            fragment: {module: compositeModule, entryPoint: "frag", targets: [{format}]},
        });
        this.compositeBindGroup = device.createBindGroup({
            layout: this.compositePipeline.getBindGroupLayout(0),
            entries: [
                {binding: 0, resource: this.commitedStrokesTexture.createView()},
                {binding: 1, resource: this.activeStrokeTexture.createView()},
            ],
        });
    }


    clearCommitted() {
        const encoder = this.device.createCommandEncoder();

        const pass = encoder.beginRenderPass({
            colorAttachments: [{
                view: this.commitedStrokesTexture.createView(),
                loadOp: "clear",
                storeOp: "store",
            }],
        });

        pass.end();
        this.device.queue.submit([encoder.finish()]);
    }


    draw({
        output,
        dabs = [],
        resetStroke = false,
        commitStroke = false,
    }: {
        output: GPUTexture,
        dabs?: readonly BrushDab[],
        resetStroke?: boolean,
        commitStroke?: boolean,
    }) {
        const encoder = this.device.createCommandEncoder();


        this.drawDabs(encoder, dabs, resetStroke);

        const pass = encoder.beginRenderPass({
            colorAttachments: [{
                view: output.createView(),
                loadOp: "clear",
                storeOp: "store",
            }],
        });
        pass.setPipeline(this.compositePipeline);
        pass.setBindGroup(0, this.compositeBindGroup);
        pass.draw(3);
        pass.end();

        if (commitStroke) {
            encoder.copyTextureToTexture(
                {texture: output},
                {texture: this.commitedStrokesTexture},
                {width: this.commitedStrokesTexture.width, height: this.commitedStrokesTexture.height},
            );
        }

        this.controlPointsRenderManager.draw(encoder, output);

        this.device.queue.submit([encoder.finish()]);
    }


    private drawDabs(encoder: GPUCommandEncoder, dabs: readonly BrushDab[], resetStroke: boolean) {
        if (dabs.length === 0 && !resetStroke) return;


        const data = new Float32Array(dabs.length * dabFloatCount);
        for (let dabIndex = 0; dabIndex < dabs.length; dabIndex++) {
            const {x, y, directionX, directionY, pressure, width} = dabs[dabIndex];
            data.set([x, y, directionX, directionY, pressure, width], dabIndex * dabFloatCount);
        }

        if (this.dabBuffer === null || this.dabBuffer.size < data.byteLength) {
            this.dabBuffer?.destroy();
            this.dabBuffer = this.device.createBuffer({
                size: Math.max(1024, data.byteLength),
                usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
            });
        }
        this.device.queue.writeBuffer(this.dabBuffer, 0, data);

        const pass = encoder.beginRenderPass({
            colorAttachments: [{
                view: this.activeStrokeTexture.createView(),
                loadOp: resetStroke ? "clear" : "load",
                storeOp: "store",
            }],
        });
        pass.setPipeline(this.dabPipeline);
        pass.setBindGroup(0, this.dabBindGroup);
        pass.setVertexBuffer(0, this.dabBuffer);
        if (dabs.length > 0) {
            pass.draw(4, dabs.length);
        }

        pass.end();
    }


    destroy() {
        this.dabBuffer?.destroy();
        this.commitedStrokesTexture.destroy();
        this.activeStrokeTexture.destroy();
        this.brushTexture.destroy();
        this.grainTexture.destroy();
    }
}
