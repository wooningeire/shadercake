import { assert, expect, test } from "vitest";
import { BrushPoint, BrushStrokeData } from "#lib/vector-brush/StrokeDraw.ts";
import { StrokeHitTester } from "#lib/vector-brush/StrokeHitTester.ts";
import { StrokeEdit } from "#lib/vector-brush/StrokeEdit.ts";
import { ProjectedBspline, ProjectedSilhouette } from "../viewport/ProjectedOutline";
import { Bspline, Polyblob } from "./Polyblob.svelte";
import { SketchProjection } from "../viewport/sketchOutline";
import { Silhouette } from "./Silhouette.svelte";


const createSilhouette = () => {
    const owner = new Polyblob({
        id: "a",
        label: "a",
    });

    const stroke = new BrushStrokeData(1, new BrushPoint(100, 100));
    stroke.points.push(
        new BrushPoint(200, 100),
        new BrushPoint(200, 200),
        new BrushPoint(100, 200),
        new BrushPoint(100, 100),
    );

    const projection = new SketchProjection(100, 100, 100);
    const silhouette = Silhouette.fit(stroke, projection);
    assert.isNotNull(silhouette);

    return new ProjectedSilhouette(owner, silhouette, projection);
};


const beginEdit = (silhouette: ProjectedSilhouette | ProjectedBspline, pointer: BrushPoint, insert: boolean) => {
    const hit = new StrokeHitTester(pointer).hit(silhouette, insert);
    assert.isNotNull(hit);

    return new StrokeEdit(hit);
};


test("dragging the closing knot moves both handles and updates the outline", () => {
    const silhouette = createSilhouette();
    const curves = silhouette.data.curves;
    const last = curves[curves.length - 1];

    expect(last.end).toBe(curves[0].start);
    const incoming = last.endTan.x;
    const outgoing = curves[0].startTan.x;

    const edit = beginEdit(silhouette, new BrushPoint(100, 100), false);
    edit.move(new BrushPoint(125, 150));
    silhouette.update();

    expect(last.endTan.x).toBeCloseTo(incoming + 25);
    expect(curves[0].startTan.x).toBeCloseTo(outgoing + 25);
    expect(silhouette.outline.samples[0]).toEqual(new Float32Array([0.25, -0.5, 0]));

    edit.cancel();
    silhouette.update();
    expect(silhouette.outline.samples[0]).toEqual(new Float32Array(3));
});


test("insertion after zoom and pan preserves closure and can be cancelled", () => {
    const original = createSilhouette();
    const originalCurves = original.outline.curves;
    const samples = original.outline.samples;

    const silhouette = new ProjectedSilhouette(original.owner, original.outline, new SketchProjection(200, 50, 75));
    const curves = silhouette.data.curves;
    const count = curves.length;

    expect(original.data.curves[0].start.x).toBe(100);
    expect(silhouette.outline.curves).toBe(originalCurves);

    const last = curves[count - 1];
    expect(last.end.x).toBe(50);
    expect(last.end.y).toBe(75);

    const edit = beginEdit(silhouette, last.sample(0.5), true);
    expect(curves.length).toBe(count + 1);

    expect(curves[count].end).toBe(curves[0].start);
    edit.move(new BrushPoint(30, 100));
    silhouette.update();
    expect(curves[count].start.x).toBeCloseTo(30, 0);

    edit.cancel();
    silhouette.update();
    expect(curves[count - 1]).toBe(last);
    expect(silhouette.outline.samples).toEqual(samples);
});


test("dragging between controls translates the full outline in view space", () => {
    const silhouette = createSilhouette();
    const samples = silhouette.outline.samples;
    const curve = silhouette.data.curves[0];

    const pointer = curve.sample(0.5);
    const edit = beginEdit(silhouette, pointer, false);

    edit.move(new BrushPoint(pointer.x + 25, pointer.y - 50));
    silhouette.update();

    for (const [index, sample] of samples.entries()) {
        expect(silhouette.outline.samples[index][0]).toBeCloseTo(sample[0] + 0.25);
        expect(silhouette.outline.samples[index][1]).toBeCloseTo(sample[1] + 0.5);
    }
});


test("editing a default spline in a preview updates the main view without moving its camera", () => {
    const owner = new Polyblob({
        id: "a",
        label: "a",
    });

    const outline = new Bspline([
        new Float32Array([0, 0, 0]),
        new Float32Array([1, 0, 0]),
        new Float32Array([1, 1, 0]),
        new Float32Array([0, 1, 0]),
    ]);

    const preview = new ProjectedBspline(owner, outline, new SketchProjection(40, 50, 50));
    const edit = beginEdit(preview, new BrushPoint(50, 50), false);
    edit.move(new BrushPoint(60, 30));

    preview.update();
    const main = new ProjectedBspline(owner, outline, new SketchProjection(100, 300, 300));

    expect(main.data.points[0]).toEqual(new BrushPoint(325, 250));
    expect(main.data.points.at(-1)).toBe(main.data.points[0]);
    expect(outline.points).toHaveLength(4);

    edit.cancel();
    preview.update();

    expect(outline.points[0]).toEqual(new Float32Array(3));
});
