@group(0) @binding(0) var tip_sampler: sampler;
@group(0) @binding(1) var tip: texture_2d<f32>;
@group(0) @binding(2) var grain_sampler: sampler;
@group(0) @binding(3) var grain: texture_2d<f32>;

override canvas_width: f32;
override canvas_height: f32;

const grain_tile_size: f32 = 600;
const grain_strength: f32 = 1.25;
const pressure_cutout: f32 = 0.45;
const flow: f32 = 0.65;

struct VertOut {
    @builtin(position) position: vec4f,
    @location(0) tip_uv: vec2f,
    @location(1) @interpolate(flat) pressure: f32,
}

@vertex
fn vert(
    @builtin(vertex_index) vertex_index: u32,
    @location(0) center_pos: vec2f,
    @location(1) direction: vec2f,
    @location(2) pressure: f32,
    @location(3) dab_width: f32,
) -> VertOut {
    let uv = vec2f(f32(vertex_index & 1u), f32(vertex_index >> 1u));
    
    let offset = (uv - 0.5) * dab_width;
    let normal = vec2f(-direction.y, direction.x);
    let pixel = center_pos + direction * offset.x + normal * offset.y;
    let position = pixel / vec2f(canvas_width, canvas_height) * vec2f(2, -2) + vec2f(-1, 1);
    return VertOut(vec4f(position, 0, 1), uv, pressure);
}

@fragment
fn frag(
    in: VertOut,
) -> @location(0) vec4f {
    let tip_alpha = 1.0 - textureSample(tip, tip_sampler, in.tip_uv).r;
    let grain_alpha = textureSample(grain, grain_sampler, in.position.xy / grain_tile_size).r;

    let curved_pressure = in.pressure * in.pressure * 2;

    let coverage = max(tip_alpha - grain_alpha * grain_strength - (1 - curved_pressure) * pressure_cutout, 0.0);
    return vec4f(0, 0, 0, coverage * in.pressure * flow);
}
