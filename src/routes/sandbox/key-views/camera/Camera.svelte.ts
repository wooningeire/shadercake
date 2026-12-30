import { mat4, type Mat4, type Vec3 } from "wgpu-matrix";

export interface CameraControlScheme {
    viewMat(): Mat4;
    viewInvMat(): Mat4;
    viewPos(): Vec3;
}

export interface CameraScreenDims {
    width(): number,
    height(): number,
}

export class Camera {
    private readonly controlScheme: CameraControlScheme;
    readonly screenDims: CameraScreenDims;

    zNear = $state(0.01);
    zFar = $state(100);
    fovY = $state(Math.PI / 2);
    ortho = $state(false);
    orthoHeightY = $state(6);

    readonly aspect = $derived.by(() => this.screenDims.width() / this.screenDims.height());

    readonly proj = $derived.by(() => {
        if (!this.ortho) {
            return mat4.perspective(this.fovY, this.aspect, this.zNear, this.zFar);
        }

        const halfHeight = this.orthoHeightY / 2;
        const halfWidth = this.aspect * halfHeight;
        return mat4.ortho(-halfWidth, halfWidth, -halfHeight, halfHeight, this.zNear, this.zFar);
    });
    readonly viewMat = $derived.by(() => this.controlScheme.viewMat());
    readonly viewInvMat = $derived.by(() => this.controlScheme.viewInvMat());
    readonly viewProjMat = $derived.by(() => mat4.mul(this.proj, this.viewMat));
    readonly viewProjInvMat = $derived.by(() => mat4.inverse(this.viewProjMat));

    readonly pos = $derived.by(() => this.controlScheme.viewPos());

    constructor({
        controlScheme,
        screenDims,
    }: {
        controlScheme: CameraControlScheme,
        screenDims: CameraScreenDims,
    }) {
        this.controlScheme = controlScheme;
        this.screenDims = screenDims;
    }
}