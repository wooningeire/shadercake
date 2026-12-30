import { BrushBspline } from "../BrushBspline";
import { BrushStrokeData, type BrushPoint } from "../StrokeDraw";
import { StrokeEntry } from "../StrokeEntry";
import shaderSrc from "./control_points.wgsl?raw";

const stride = 4 * Float32Array.BYTES_PER_ELEMENT;


export class GpuControlPointsRenderManager {
    private readonly pipeline: GPURenderPipeline;
    private buffer: GPUBuffer | null = null;
    private hasHandles = false;
    private selected: StrokeEntry | null = null;

    private highlightBuffer: GPUBuffer | null = null;
    private nHighlights = 0;
    private highlightVertex = 12;
    private readonly marker = new Float32Array(4);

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


    select(entry: StrokeEntry | null, refresh = false) {
        if (!refresh && entry === this.selected) {
            return;
        }

        this.selected = entry;
        this.buffer?.destroy();
        this.buffer = null;

        if (entry !== null) {
            this.uploadControls(entry);
        }
    }

    private uploadControls(entry: StrokeEntry) {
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


    highlight(target: StrokeEntry | BrushPoint | null) {
        this.nHighlights = 0;
        if (target === null) {
            return;
        }

        let positions = this.marker;
        if (target instanceof StrokeEntry) {
            this.highlightVertex = 16;
            positions = this.strokePositions(target);
        } else {
            this.highlightVertex = 12;
            positions[0] = target.x;
            positions[1] = target.y;
        }

        if (this.highlightBuffer === null || this.highlightBuffer.size < positions.byteLength) {
            this.highlightBuffer?.destroy();
            this.highlightBuffer = this.device.createBuffer({
                size: positions.byteLength,
                usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
            });
        }

        this.nHighlights = positions.byteLength / stride;
        this.device.queue.writeBuffer(this.highlightBuffer, 0, positions);
    }


    private strokePositions(entry: StrokeEntry) {
        const data = entry.data;
        if (data instanceof BrushStrokeData) {
            return this.segments(data.points[0], data.points, data.points.length);
        }

        let count = 0;
        for (const curve of data.curves) {
            count += Math.max(1, curve.nSamples());
        }

        return this.segments(data.curves[0].start, data.samples(), count);
    }

    private segments(previous: BrushPoint, points: Iterable<BrushPoint>, count: number) {
        const positions = new Float32Array(count * 4);
        let offset = 0;

        for (const point of points) {
            positions[offset++] = previous.x;
            positions[offset++] = previous.y;

            positions[offset++] = point.x;
            positions[offset++] = point.y;
            previous = point;
        }

        return positions;
    }


    draw(encoder: GPUCommandEncoder, output: GPUTexture) {
        if (this.buffer === null && this.nHighlights === 0) {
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

        if (this.buffer !== null) {
            this.drawControls(pass, this.buffer);
        }

        if (this.highlightBuffer !== null && this.nHighlights > 0) {
            pass.setVertexBuffer(0, this.highlightBuffer);
            pass.draw(4, this.nHighlights, this.highlightVertex);
        }

        pass.end();
    }

    private drawControls(pass: GPURenderPassEncoder, buffer: GPUBuffer) {
        pass.setVertexBuffer(0, buffer);
        const count = buffer.size / stride;

        if (this.hasHandles) {
            pass.draw(4, count, 0);
            pass.draw(4, count, 4);
        }

        pass.draw(4, count, 8);
    }


    destroy() {
        this.buffer?.destroy();
        this.buffer = null;

        this.highlightBuffer?.destroy();
        this.highlightBuffer = null;
    }
}
