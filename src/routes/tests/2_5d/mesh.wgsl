@group(0) @binding(0) var<uniform> view_proj_mat: mat4x4f;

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
    return vec4f(normalize(normal) * 0.5 + vec3f(0.5), 1.0);
}
