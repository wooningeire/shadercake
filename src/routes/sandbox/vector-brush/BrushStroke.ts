import { lerp } from "#lib/math.ts";


const DEFAULT_PRESSURE = 0.8;

export class BrushPoint {
    constructor(
        public x = 0,
        public y = 0,
        public pressure = 0,
    ) {}
}

export const interpolate = (a: BrushPoint, b: BrushPoint, t: number) => {
    return new BrushPoint(
        lerp(a.x, b.x, t),
        lerp(a.y, b.y, t),
        lerp(a.pressure, b.pressure, t),
    );
};

export class BrushStrokeData {
    readonly points: BrushPoint[];

    constructor(readonly brushWidth: number, startPoint: BrushPoint) {
        this.points = [startPoint];
    }
}

export class BrushDab extends BrushPoint {
    constructor(
        point: BrushPoint,
        readonly directionX: number,
        readonly directionY: number,
        readonly width: number,
    ) {
        super(point.x, point.y, Math.sqrt(point.pressure));
    }
}


export const brushPointFromEvent = (event: PointerEvent, canvas: HTMLCanvasElement) => {
    const bounds = canvas.getBoundingClientRect();
    let pressure = DEFAULT_PRESSURE;

    if (event.pointerType === "pen") {
        pressure = event.pressure;
    }

    return new BrushPoint(
        (event.clientX - bounds.left) * canvas.width / bounds.width,
        (event.clientY - bounds.top) * canvas.height / bounds.height,
        pressure,
    );
};


class BrushDabsList {
    readonly dabs: BrushDab[] = [];
    replaceFirstDab = false;
}


export class BrushStroke {
    readonly data: BrushStrokeData;

    private previousPoint: BrushPoint;
    private readonly dabSpacing: number;
    private distanceToNextDab: number;
    private hasDirection = false;

    constructor(startPoint: BrushPoint, brushWidth: number) {
        this.data = new BrushStrokeData(brushWidth, startPoint);
        this.previousPoint = startPoint;

        this.dabSpacing = brushWidth * 0.05;
        this.distanceToNextDab = this.dabSpacing;
    }

    createFirstDab() {
        return new BrushDab(this.previousPoint, 1, 0, this.data.brushWidth);
    }


    replay(points: Iterable<BrushPoint>) {
        const dabsBatch = new BrushDabsList();

        for (const point of points) {
            this.addDabs(point, dabsBatch);
        }

        const {dabs} = dabsBatch;
        if (dabs.length === 0) {
            dabs.push(this.createFirstDab());
        }

        return dabs;
    }


    extend(points: Iterable<BrushPoint>, ending = false) {
        const dabsBatch = new BrushDabsList();

        for (const point of points) {
            const previous = this.previousPoint;
            if (ending && point.pressure === 0) {
                point.pressure = previous.pressure;
            }

            if (point.x === previous.x && point.y === previous.y && point.pressure === previous.pressure) {
                continue;
            }

            this.data.points.push(point);
            this.addDabs(point, dabsBatch);
        }

        return dabsBatch;
    }


    private addDabs(point: BrushPoint, batch: BrushDabsList) {
        const previous = this.previousPoint;
        this.previousPoint = point;

        const dx = point.x - previous.x;
        const dy = point.y - previous.y;
        const distance = Math.hypot(dx, dy);

        if (distance === 0 || this.dabSpacing <= 0) return;

        const directionX = dx / distance;
        const directionY = dy / distance;
        const width = this.data.brushWidth;

        if (!this.hasDirection) {
            this.hasDirection = true;
            batch.replaceFirstDab = true;
            batch.dabs.push(new BrushDab(previous, directionX, directionY, width));
        }

        let offset = this.distanceToNextDab;
        while (offset <= distance) {
            const sample = interpolate(previous, point, offset / distance);
            batch.dabs.push(new BrushDab(sample, directionX, directionY, width));
            offset += this.dabSpacing;
        }

        this.distanceToNextDab = offset - distance;
    }
}
