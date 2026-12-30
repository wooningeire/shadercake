import { expect, test } from "vitest";
import { BrushBspline } from "./BrushBspline";
import { BrushPoint, BrushStroke } from "./BrushStroke";
import { BrushstrokeEntry } from "./BrushstrokeEntry";
import { StrokeEdit } from "./StrokeEdit";


const createStroke = () => {
    const stroke = new BrushStroke(new BrushPoint(0, 0, 0.2), 12);
    stroke.extend([new BrushPoint(120, 0, 0.8)]);

    return stroke.data;
};

const createBspline = () => {
    return new BrushstrokeEntry("bspline", new BrushBspline(createStroke()));
};


test("splitting a curved stroke preserves its shape and pressure almost exactly", () => {
    const entry = createBspline();
    const original = entry.data.curves[0];
    original.startTan.y = 80;

    const edit = new StrokeEdit(entry, original.sample(0.36));
    expect(edit.begin({
        insert: true,
        translate: false,
    })).toBe(true);

    const [left, right] = entry.data.curves;
    expect(left.end).toBe(right.start);
    const t = left.end.x / 120;

    for (const u of [0, 0.2, 0.5, 0.7, 1]) {
        const a = original.sample(t * u);
        const b = original.sample(t + (1 - t) * u);

        for (const key of ["x", "y", "pressure"] as const) {
            expect(left.sample(u)[key]).toBeCloseTo(a[key], 8);
            expect(right.sample(u)[key]).toBeCloseTo(b[key], 8);
        }
    }

    edit.cancel();
    expect(entry.data.curves).toEqual([original]);
});


test("moving a knot translates both handles and maintains the grab offset", () => {
    const entry = createBspline();
    const edit = new StrokeEdit(entry, new BrushPoint(60, 0));
    edit.begin({
        insert: true,
        translate: false,
    });

    const [left, right] = entry.data.curves;
    const move = new StrokeEdit(entry, new BrushPoint(62, -2));
    expect(move.begin({
        insert: false,
        translate: false,
    })).toBe(true);

    move.move(new BrushPoint(70, 18));
    move.move(new BrushPoint(72, 28));

    expect(left.end.x).toBeCloseTo(70);
    expect(right.start.y).toBeCloseTo(30);
    expect(left.end.pressure).toBeCloseTo(0.5);

    expect(left.endTan.y).toBeCloseTo(30);
    expect(right.startTan.y).toBeCloseTo(30);
    expect(left.startTan.y).toBe(0);
});


test("dragging a handle changes the dabs independently of the endpoints", () => {
    const entry = createBspline();
    const curve = entry.data.curves[0];
    const edit = new StrokeEdit(entry, new BrushPoint(40, 0));

    expect(edit.begin({
        insert: false,
        translate: false,
    })).toBe(true);
    edit.move(new BrushPoint(40, 90));

    expect(curve.start.y).toBe(0);
    expect(curve.endTan.y).toBe(0);
    expect(entry.constructDabs()[50].y).toBeGreaterThan(0);

    edit.cancel();
    expect(entry.constructDabs()[50].y).toBe(0);
});


test("raw strokes support moving and inserting samples without needing to refit", () => {
    const entry = new BrushstrokeEntry("none", createStroke());
    const edit = new StrokeEdit(entry, new BrushPoint(60, 2));

    expect(edit.begin({
        insert: true,
        translate: false,
    })).toBe(true);
    edit.move(new BrushPoint(60, 12));

    expect(entry.data.points[1]).toEqual(new BrushPoint(60, 10, 0.5));
    expect(entry.constructDabs()[50].width).toBe(12);

    edit.cancel();
    expect(entry.data.points).toEqual(createStroke().points);
});


test("a stroke with one point can move without splitting or moving its shared point twice", () => {
    const stroke = new BrushStroke(new BrushPoint(20, 20, 0.36), 8);
    const entry = new BrushstrokeEntry("bspline", new BrushBspline(stroke.data));

    const miss = new StrokeEdit(entry, new BrushPoint(50, 50));
    expect(miss.begin({
        insert: false,
        translate: false,
    })).toBe(false);

    const edit = new StrokeEdit(entry, new BrushPoint(20, 20));
    expect(edit.begin({
        insert: true,
        translate: false,
    })).toBe(false);
    expect(edit.begin({
        insert: false,
        translate: false,
    })).toBe(true);

    edit.move(new BrushPoint(30, 40));
    const dabs = entry.constructDabs();

    expect(dabs).toHaveLength(1);
    expect(dabs[0].x).toBe(30);
    expect(dabs[0].pressure).toBeCloseTo(0.6);
});
