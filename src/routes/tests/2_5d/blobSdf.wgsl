@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct Uniforms {
    view_proj_mat: mat4x4f,
    aspect: f32,
    fov_y: f32,
}

struct VertOut {
    @builtin(position) pos_builtin: vec4f,
    @location(0) uv: vec2f,
}

struct FragOut {
    @builtin(frag_depth) depth_builtin: f32,
    @location(0) col: vec4f,
}


@vertex
fn vert(
    @location(0) uv: vec2f,
) -> VertOut {
    var out: VertOut;

    out.pos_builtin = vec4f(uv, 0, 1);
    out.uv = uv;

    return out;
}

@fragment
fn frag(
    in: VertOut,
) -> FragOut {
    var uv_square = in.uv;
    uv_square.x *= uniforms.aspect;

    let ndc_ray_dir = vec4f(tan(uv_square * uniforms.fov_y / 2), -1, 0);
    let ray_dir = normalize((uniforms.view_proj_mat * ndc_ray_dir).xyz);


    var out: FragOut;

    out.col = vec4f(ray_dir, 1);

    return out;
}


fn sdf(pos: vec3f) -> f32 {
    return 0;
}