import { onMount } from "svelte";
import type { BrushBspline } from "./BrushBspline";
import tipSrc from "./abominable_snowman.png";
import grainSrc from "./tex9.png";
import { BrushStroke, brushPointFromEvent, type BrushStrokeData } from "./BrushStroke";
import { GpuBrushRenderManager } from "./brush-render/GpuBrushRenderManager";
import { loadBrushTexture } from "./brush-textures/loadBrushTexture";


export class GpuRunner {
    private readonly canvas: HTMLCanvasElement;
    private readonly device: GPUDevice;
    private readonly context: GPUCanvasContext;
    private readonly brushRenderManager: GpuBrushRenderManager;
    private readonly getBrushWidthBase: () => number;
    private activeStroke: {pointerId: number, stroke: BrushStroke} | null = null;

    private constructor({
        canvas,
        device,
        context,
        brushRenderManager,
        getBrushWidthBase,
    }: {
        canvas: HTMLCanvasElement,
        device: GPUDevice,
        context: GPUCanvasContext,
        brushRenderManager: GpuBrushRenderManager,
        getBrushWidthBase: () => number,
    }) {
        this.canvas = canvas;
        this.device = device;
        this.context = context;
        this.brushRenderManager = brushRenderManager;
        this.getBrushWidthBase = getBrushWidthBase;
    }


    static mount({
        getCanvas,
        getBrushWidthBase,
        onFinishStroke,
    }: {
        getCanvas: () => HTMLCanvasElement | null,
        getBrushWidthBase: () => number,
        onFinishStroke: (strokeData: BrushStrokeData) => BrushBspline | null,
    }) {
        onMount(() => {
            let runner: GpuRunner | null = null;

            const abortController = new AbortController();
            const signal = abortController.signal;
            

            (async () => {
                const canvas = getCanvas();
                if (canvas === null) return;

                const gpu = navigator.gpu;
                if (gpu === undefined) return;

                const adapter = await gpu.requestAdapter();
                if (adapter === null || signal.aborted) return;

                const context = canvas.getContext("webgpu");
                if (context === null) return;

                const device = await adapter.requestDevice();
                try {
                    const brushTexture = await loadBrushTexture({device, signal, src: tipSrc});
                    const grainTexture = await loadBrushTexture({device, signal, src: grainSrc});

                    const format = gpu.getPreferredCanvasFormat();

                    const brushRenderManager = new GpuBrushRenderManager({
                        device,
                        format,
                        brushTexture,
                        grainTexture,
                        width: canvas.width,
                        height: canvas.height,
                    });

                    context.configure({
                        device,
                        format,
                        alphaMode: "premultiplied",
                        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
                    });

                    runner = new GpuRunner({
                        canvas,
                        device,
                        context,
                        brushRenderManager,
                        getBrushWidthBase,
                    });

                    brushRenderManager.draw({output: context.getCurrentTexture()});
                    runner.listenForStrokes(signal, onFinishStroke);
                } catch (error) {
                    if (runner === null) {
                        device.destroy();
                    } else {
                        runner.destroy();
                        runner = null;
                    }
                    throw error;
                }
            })();

            return () => {
                abortController.abort();
                runner?.destroy();
            };
        });
    }


    private listenForStrokes(
        signal: AbortSignal,
        onFinishStroke: (strokeData: BrushStrokeData) => BrushBspline | null,
    ) {
        const canvas = this.canvas;

        // TODO: we shouldn't control DOM here

        canvas.addEventListener("pointerdown", (event: PointerEvent) => {
            if (this.activeStroke !== null || event.button !== 0) return;

            this.canvas.setPointerCapture(event.pointerId);
            const stroke = new BrushStroke({
                startPoint: brushPointFromEvent(event, this.canvas),
                brushWidth: this.getBrushWidthBase(),
            });
            this.activeStroke = {pointerId: event.pointerId, stroke};
            this.brushRenderManager.draw({
                output: this.context.getCurrentTexture(),
                dabs: [stroke.firstDab()],
                resetStroke: true,
            });
        }, {signal});

        canvas.addEventListener("pointermove", (event: PointerEvent) => {
            if (this.activeStroke?.pointerId !== event.pointerId) return;

            const coalesced = event.getCoalescedEvents?.();
            const samples = coalesced?.length ? coalesced : [event];
            
            const points = samples.map(sample => brushPointFromEvent(sample, this.canvas));
            const {dabs, replaceFirstDab} = this.activeStroke.stroke.extend(points);
            if (dabs.length === 0) return;


            this.brushRenderManager.draw({
                output: this.context.getCurrentTexture(),
                dabs,
                resetStroke: replaceFirstDab,
            });
        }, {signal});



        const endStroke = (event: PointerEvent) => {
            if (this.activeStroke?.pointerId !== event.pointerId) return;

            const {stroke} = this.activeStroke;
            const points = event.type === "pointerup" ? [brushPointFromEvent(event, this.canvas)] : [];
            const {dabs, replaceFirstDab} = stroke.extend(points, true);
            this.activeStroke = null;

            const spline = onFinishStroke(stroke.data);

            this.brushRenderManager.draw({
                output: this.context.getCurrentTexture(),
                dabs: spline?.constructDabs() ?? dabs,
                resetStroke: spline !== null || replaceFirstDab,
                commitStroke: true,
            });
        };

        canvas.addEventListener("pointerup", endStroke, {signal});

        canvas.addEventListener("pointercancel", endStroke, {signal});

        canvas.addEventListener("lostpointercapture", endStroke, {signal});
    }


    destroy() {
        this.brushRenderManager.destroy();
        this.context.unconfigure();
        this.device.destroy();
    }
}
