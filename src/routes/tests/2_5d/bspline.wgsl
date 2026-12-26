@group(0) @binding(0) var<uniform> view_proj_mat: mat4x4f;


@vertex
fn vert(
    @location(0) pos: vec3f,
) -> @builtin(position) vec4f {
    return view_proj_mat * vec4f(pos, 1);
}

@vertex
fn vertScreenOverlay(
    @location(0) pos: vec3f,
) -> @builtin(position) vec4f {
    return vec4f(pos, 1);
}

@fragment
fn frag() -> @location(0) vec4f {
    return vec4f(1);
}
