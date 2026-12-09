import brushTextureSrc from "../abominable_snowman.png";

export const loadBrushTexture = async ({
    device,
    signal,
}: {
    device: GPUDevice,
    signal: AbortSignal,
}) => {
    const response = await fetch(brushTextureSrc, {signal});
    if (!response.ok) throw new Error(`brush texture request failed (${response.status})`);

    const bitmap = await createImageBitmap(await response.blob());
    try {
        signal.throwIfAborted();

        const size = {
            width: bitmap.width,
            height: bitmap.height,
        };
        
        const texture = device.createTexture({
            label: "brush texture",
            size,
            format: "rgba8unorm",
            usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
        });

        device.queue.copyExternalImageToTexture(
            {source: bitmap},
            {texture, premultipliedAlpha: true},
            size,
        );

        return texture;
    } finally {
        bitmap.close();
    }
};
