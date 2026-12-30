@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct Uniforms {
    view_proj_mat: mat4x4f,
    view_inv_mat: mat4x4f,
    aspect: f32,
    fov_y: f32,
    ortho: u32,
    ortho_height_y: f32,
}

struct VertOut {
    @builtin(position) pos_builtin: vec4f,
    @location(0) pos: vec3f,
    @location(1) uv: vec2f,
    @location(2) col: vec3f,
}


@vertex
fn vert(
    @location(0) pos: vec3f,
    @location(1) col: vec3f,
) -> VertOut {
    var out: VertOut;

    let frustum_pos = uniforms.view_proj_mat * vec4f(pos, 1);

    out.pos_builtin = frustum_pos;
    out.pos = pos;
    out.uv = frustum_pos.xy / frustum_pos.w;
    out.col = col;

    return out;
}

@fragment
fn frag(
    in: VertOut,
) -> @location(0) vec4f {
    return vec4f(in.col, 1);
}