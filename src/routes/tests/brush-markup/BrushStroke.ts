const DEFAULT_PRESSURE = 0.8;

type BrushPoint = {
    x: number,
    y: number,
    pressure: number,
};

export type BrushStrokeData = {
    brushWidth: number,
    points: BrushPoint[],
};

export type BrushDab = BrushPoint & {
    directionX: number,
    directionY: number,
    width: number,
};

export const brushPointFromEvent = (event: PointerEvent, canvas: HTMLCanvasElement): BrushPoint => {
    const bounds = canvas.getBoundingClientRect();

    return {
        x: (event.clientX - bounds.left) * canvas.width / bounds.width,
        y: (event.clientY - bounds.top) * canvas.height / bounds.height,
        pressure: event.pointerType === "pen" ? event.pressure : DEFAULT_PRESSURE,
    };
};


export class BrushStroke {
    readonly data: BrushStrokeData;

    private previousPoint: BrushPoint;
    private readonly dabSpacing: number;
    private distanceToNextDab: number;
    private hasDirection = false;

    constructor({
        startPoint,
        brushWidth,
    }: {
        startPoint: BrushPoint,
        brushWidth: number,
    }) {
        this.data = {
            brushWidth,
            points: [startPoint],
        };

        this.previousPoint = startPoint;
        this.dabSpacing = brushWidth * 0.07;
        this.distanceToNextDab = this.dabSpacing;
    }

    firstDab(): BrushDab {
        return {
            ...this.previousPoint,
            pressure: Math.sqrt(this.previousPoint.pressure),
            directionX: 1,
            directionY: 0,
            width: this.data.brushWidth,
        };
    }

    extend(points: readonly BrushPoint[], ending = false) {
        const dabs: BrushDab[] = [];
        let replaceFirstDab = false;

        for (const point of points) {
            const previous = this.previousPoint;
            const pressure = ending && point.pressure === 0 ? previous.pressure : point.pressure;
            this.previousPoint = {...point, pressure};
            this.data.points.push(this.previousPoint);

            if (this.dabSpacing <= 0) continue;

            const dx = point.x - previous.x;
            const dy = point.y - previous.y;
            const distance = Math.hypot(dx, dy);
            if (distance === 0) continue;

            const directionX = dx / distance;
            const directionY = dy / distance;
            if (!this.hasDirection) {
                this.hasDirection = true;
                replaceFirstDab = true;
                dabs.push({
                    ...previous,
                    pressure: Math.sqrt(previous.pressure),
                    directionX,
                    directionY,
                    width: this.data.brushWidth,
                });
            }



            let offset = this.distanceToNextDab;
            while (offset <= distance) {
                const t = offset / distance;
                dabs.push({
                    x: previous.x + dx * t,
                    y: previous.y + dy * t,
                    pressure: Math.sqrt(previous.pressure + (pressure - previous.pressure) * t),
                    directionX,
                    directionY,
                    width: this.data.brushWidth,
                });

                offset += this.dabSpacing;
            }
            this.distanceToNextDab = offset - distance;
        }

        return {dabs, replaceFirstDab};
    }
}
