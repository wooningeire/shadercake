import { mat4 } from "wgpu-matrix";

export const PI = Math.PI;
export const REV = 2 * PI;
export const PI_2 = PI / 2;

export const mod = (a: number, b: number) => {
    const remainder = a % b;

    if (remainder < 0) {
        return remainder + b;
    }
    return remainder;
};

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const lerp = (start: number, end: number, fac: number) => start * (1 - fac) + end * fac;