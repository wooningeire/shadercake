import type { Camera } from "../camera/Camera.svelte";

export class GpuUniformsManager {
    private readonly device: GPUDevice;

    readonly uniformsBuffer: GPUBuffer;

    constructor({
        device,
    }: {
        device: GPUDevice,
    }) {
        this.device = device;

        const uniformsBuffer = device.createBuffer({
            label: "uniforms buffer",
            size: 64 + 64 + 4 + 4 + 8,
            usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        this.uniformsBuffer = uniformsBuffer;
    }

    writeCamera(camera: Camera) {
        this.device.queue.writeBuffer(this.uniformsBuffer, 0, camera.viewProjMat);
        this.device.queue.writeBuffer(this.uniformsBuffer, 64, camera.viewInvMat);
        this.device.queue.writeBuffer(this.uniformsBuffer, 64 + 64, new Float32Array([camera.aspect]));
        this.device.queue.writeBuffer(this.uniformsBuffer, 64 + 64 + 4, new Float32Array([camera.fovY]));
        this.device.queue.writeBuffer(this.uniformsBuffer, 64 + 64 + 4 + 4, new Uint32Array([Number(camera.ortho)]));
        this.device.queue.writeBuffer(this.uniformsBuffer, 64 + 64 + 4 + 4 + 4, new Float32Array([Number(camera.orthoHeightY)]));
    }

    destroy() {
        this.uniformsBuffer.destroy();
    }
}