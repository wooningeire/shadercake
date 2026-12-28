@group(0) @binding(0) var<uniform> view_proj_mat: mat4x4f;
@group(0) @binding(1) var texture_sampler: sampler;
@group(0) @binding(2) var matcap_texture_source: texture_2d<f32>;

struct VertexOutput {
    @builtin(position) position: vec4f,
    @location(0) normal: vec3f,
}

@vertex
fn vert(
    @location(0) pos: vec3f,
    @location(1) normal: vec3f,
) -> VertexOutput {
    return VertexOutput(view_proj_mat * vec4f(pos, 1), normal);
}

@fragment
fn frag(@location(0) normal: vec3f) -> @location(0) vec4f {
    let local_normal = (view_proj_mat * vec4f(normal, 0)).xyz;

    let matcap_uv = local_normal.xy * vec2f(0.5, -0.5) + 0.5;

    return textureSample(matcap_texture_source, texture_sampler, matcap_uv);
}
