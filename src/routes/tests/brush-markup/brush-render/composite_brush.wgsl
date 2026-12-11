@group(0) @binding(0) var painting: texture_2d<f32>;
@group(0) @binding(1) var stroke: texture_2d<f32>;

const stroke_opacity: f32 = 0.8;

@vertex
fn vert(@builtin(vertex_index) vertex_index: u32) -> @builtin(position) vec4f {
    let uv = vec2f(f32(vertex_index & 1u), f32(vertex_index >> 1u)) * 2;
    return vec4f(uv * vec2f(2, -2) + vec2f(-1, 1), 0, 1);
}

@fragment
fn frag(@builtin(position) position: vec4f) -> @location(0) vec4f {
    let pixel = vec2i(position.xy);
    let painting_alpha = textureLoad(painting, pixel, 0).a;
    let stroke_alpha = textureLoad(stroke, pixel, 0).a * stroke_opacity;
    return vec4f(0, 0, 0, stroke_alpha + painting_alpha * (1 - stroke_alpha));
}
