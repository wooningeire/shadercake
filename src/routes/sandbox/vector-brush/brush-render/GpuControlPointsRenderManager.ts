import { BrushBspline } from "../BrushBspline";
import { BrushStrokeData } from "../BrushStroke";
import type { BrushstrokeEntry } from "../BrushstrokeEntry";
import shaderSrc from "./control_points.wgsl?raw";

const stride = 4 * Float32Array.BYTES_PER_ELEMENT;


export class GpuControlPointsRenderManager {
    private readonly pipeline: GPURenderPipeline;
    private buffer: GPUBuffer | null = null;
    private hasHandles = false;

    constructor(
        private readonly device: GPUDevice,
        format: GPUTextureFormat,
        width: number,
        height: number,
    ) {
        const module = device.createShaderModule({
            label: "control points shader module",
            code: shaderSrc,
        });

        this.pipeline = device.createRenderPipeline({
            label: "control points render pipeline",

            layout: "auto",
            vertex: {
                module,
                constants: {
                    canvasWidth: width,
                    canvasHeight: height,
                },
                buffers: [{
                    arrayStride: stride,
                    stepMode: "instance",
                    attributes: [{
                        shaderLocation: 0,
                        offset: 0,
                        format: "float32x4",
                    }],
                }],
            },
            fragment: {
                module,
                targets: [{format}],
            },
            primitive: {
                topology: "triangle-strip",
            },
        });
    }


    select(entry: BrushstrokeEntry | null) {
        this.destroy();
        if (entry === null) return;


        if (entry.data instanceof BrushBspline) {
            this.hasHandles = true;

            const positions = this.allocate(entry.data.curves.length * 2);
            let offset = 0;

            for (const {start, startTan, endTan, end} of entry.data.curves) {
                positions.set([start.x, start.y, startTan.x, startTan.y], offset);
                positions.set([end.x, end.y, endTan.x, endTan.y], offset + 4);
                offset += 8;
            }

        }
        
        else if (entry.data instanceof BrushStrokeData) {
            this.hasHandles = false;

            const positions = this.allocate(entry.data.points.length);
            let offset = 0;

            for (const point of entry.data.points) {
                positions[offset] = point.x;
                positions[offset + 1] = point.y;
                offset += 4;
            }
        }

        this.buffer?.unmap();
    }


    private allocate(count: number) {
        this.buffer = this.device.createBuffer({
            size: count * stride,
            usage: GPUBufferUsage.VERTEX,
            mappedAtCreation: true,
        });

        return new Float32Array(this.buffer.getMappedRange());
    }


    draw(encoder: GPUCommandEncoder, output: GPUTexture) {
        if (this.buffer === null) {
            return;
        }

        const pass = encoder.beginRenderPass({
            colorAttachments: [{
                view: output.createView(),
                loadOp: "load",
                storeOp: "store",
            }],
        });

        pass.setPipeline(this.pipeline);
        pass.setVertexBuffer(0, this.buffer);

        const count = this.buffer.size / stride;
        if (this.hasHandles) {
            pass.draw(4, count, 0);
            pass.draw(4, count, 4);
        }

        pass.draw(4, count, 8);
        pass.end();
    }


    destroy() {
        this.buffer?.destroy();
        this.buffer = null;
    }
}
