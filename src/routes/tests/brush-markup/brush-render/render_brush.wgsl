@group(0) @binding(0) var texture_sampler: sampler;
@group(0) @binding(1) var texture_source: texture_2d<f32>;

struct VertOut {
    @builtin(position) position: vec4f,
    @location(0) texture_uv: vec2f,
}

@vertex
fn vert(
    @builtin(vertex_index) vertex_index: u32,
) -> VertOut {
    let texture_uv = array(
        vec2f(0, 0),
        vec2f(2, 0),
        vec2f(0, 2),
    )[vertex_index];
    
    let position = texture_uv * vec2f(2, -2) + vec2f(-1, 1);
    
    return VertOut(vec4f(position, 0, 1), texture_uv);
}

@fragment
fn frag(
    in: VertOut,
) -> @location(0) vec4f {
    return textureSample(texture_source, texture_sampler, in.texture_uv);
}
