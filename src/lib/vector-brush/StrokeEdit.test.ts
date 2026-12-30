import { assert, expect, expectTypeOf, test } from "vitest";
import { BrushBspline } from "./BrushBspline";
import { BrushPoint, StrokeDraw } from "./StrokeDraw";
import { StrokeEntry, type Stroke } from "./StrokeEntry";
import { StrokeEdit } from "./StrokeEdit";
import { StrokeHitTester } from "./StrokeHitTester";


const createStroke = () => {
    const stroke = new StrokeDraw(new BrushPoint(0, 0, 0.2), 12);
    stroke.extend([new BrushPoint(120, 0, 0.8)]);

    return stroke.data;
};

const createBspline = () => {
    return new StrokeEntry("bspline", BrushBspline.fit(createStroke()));
};


const hit = <Entry extends Stroke>(entry: Entry, pointer: BrushPoint, insert = false) => {
    const result = new StrokeHitTester(pointer).hit(entry, insert);
    assert.isNotNull(result);

    return result;
};


test("hover prioritizes the nearest control point unless translating the stroke", () => {
    const entry = createBspline();
    const curve = entry.data.curves[0];
    const pointer = new BrushPoint(38, 1);

    expect(hit(entry, pointer).point).toBe(curve.startTan);
    expect(hit(entry, new BrushPoint(2, 0)).point).toBe(curve.start);
    expect(hit(entry, new BrushPoint(55, 2)).point).toBeNull();

    const translate = new StrokeHitTester(pointer);
    const translated = translate.find([entry]);
    assert.isNotNull(translated);

    expectTypeOf(translated.entry).toEqualTypeOf<StrokeEntry<"bspline">>();
    expect(translated.entry).toBe(entry);
    expect(translated.point).toBeNull();

    expect(new StrokeHitTester(new BrushPoint(55, 30)).hit(entry)).toBeNull();
});


test("selecting and inserting uses the topmost stroke and skips its endpoints", () => {
    const top = new StrokeEntry("none", createStroke());
    const entries = [createBspline(), top];

    const tester = new StrokeHitTester(new BrushPoint(60, 4));
    const result = tester.find(entries, true);
    assert.isNotNull(result);

    expect(result.entry).toBe(top);
    expect(top.data.points).toHaveLength(2);

    new StrokeEdit(result);
    expect(top.data.points[1]).toBe(result.point);

    const endpoint = new StrokeHitTester(new BrushPoint(0, 0));
    expect(endpoint.find(entries, true)).toBeNull();
    expect(endpoint.entry).toBe(top);
});


test("hover previews the insertion position without splitting a curve or adding a raw point", () => {
    const raw = new StrokeEntry("none", createStroke());
    const spline = createBspline();

    for (const entry of [raw, spline]) {
        const {point} = hit(entry, new BrushPoint(60, 4), true);
        assert.isNotNull(point);

        expect(point.x).toBeCloseTo(60);
        expect(point.y).toBeCloseTo(0);

        expect(new StrokeHitTester(new BrushPoint(0, 0)).hit(entry, true)).toBeNull();
    }

    expect(raw.data.points).toHaveLength(2);
    expect(spline.data.curves).toHaveLength(1);
    expect(hit(raw, new BrushPoint(118, 3)).point).toBe(raw.data.points[1]);
});


test("splitting a curved stroke preserves its shape and pressure almost exactly", () => {
    const entry = createBspline();
    const original = entry.data.curves[0];
    original.startTan.y = 80;

    const edit = new StrokeEdit(hit(entry, original.sample(0.36), true));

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
    new StrokeEdit(hit(entry, new BrushPoint(60, 0), true));

    const [left, right] = entry.data.curves;
    const move = new StrokeEdit(hit(entry, new BrushPoint(62, -2)));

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
    const edit = new StrokeEdit(hit(entry, new BrushPoint(40, 0)));

    edit.move(new BrushPoint(40, 90));

    expect(curve.start.y).toBe(0);
    expect(curve.endTan.y).toBe(0);
    expect(entry.constructDabs()[50].y).toBeGreaterThan(0);

    edit.cancel();
    expect(entry.constructDabs()[50].y).toBe(0);
});


test("raw strokes support moving and inserting samples without needing to refit", () => {
    const entry = new StrokeEntry("none", createStroke());
    const edit = new StrokeEdit(hit(entry, new BrushPoint(60, 2), true));

    expectTypeOf(edit.entry).toEqualTypeOf<StrokeEntry<"none">>();
    edit.move(new BrushPoint(60, 12));

    expect(entry.data.points[1]).toEqual(new BrushPoint(60, 10, 0.5));
    expect(entry.constructDabs()[50].width).toBe(12);

    edit.cancel();
    expect(entry.data.points).toEqual(createStroke().points);
});


test("a stroke with one point can move without splitting or moving its shared point twice", () => {
    const stroke = new StrokeDraw(new BrushPoint(20, 20, 0.36), 8);
    const entry = new StrokeEntry("bspline", BrushBspline.fit(stroke.data));

    const pointer = new BrushPoint(20, 20);
    expect(new StrokeHitTester(new BrushPoint(50, 50)).hit(entry)).toBeNull();
    expect(new StrokeHitTester(pointer).hit(entry, true)).toBeNull();

    const edit = new StrokeEdit(hit(entry, pointer));
    edit.move(new BrushPoint(30, 40));
    const dabs = entry.constructDabs();

    expect(dabs).toHaveLength(1);
    expect(dabs[0].x).toBe(30);
    expect(dabs[0].pressure).toBeCloseTo(0.6);
});
