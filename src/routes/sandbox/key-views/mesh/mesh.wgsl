struct Camera {
    view_proj_mat: mat4x4f,
    view_inv_mat: mat4x4f,
}

@group(0) @binding(0) var<uniform> camera: Camera;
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
    return VertexOutput(camera.view_proj_mat * vec4f(pos, 1), normal);
}

@fragment
fn frag(@location(0) normal: vec3f) -> @location(0) vec4f {
    let local_normal = vec2f(
        dot(camera.view_inv_mat[0].xyz, normal),
        dot(camera.view_inv_mat[1].xyz, normal),
    );

    let matcap_uv = local_normal * vec2f(0.5, -0.5) + 0.5;

    return textureSample(matcap_texture_source, texture_sampler, matcap_uv);
}
