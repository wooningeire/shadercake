@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct Uniforms {
    view_proj_mat: mat4x4f,
    view_inv_mat: mat4x4f,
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

    let ndc_ray_dir = vec4f(uv_square, -1, 0);
    let ray_dir = normalize((uniforms.view_inv_mat * ndc_ray_dir).xyz);


    const N_RAYMARCH_STEPS = 64u;
    
    var found = false;
    var pos = uniforms.view_inv_mat[3].xyz;
    for (var i = 0u; i < N_RAYMARCH_STEPS; i++) {
        let distance = sdf(pos);
        pos += distance * ray_dir;

        if distance < 1e-3 {
            found = true;
            break;
        }
    }

    if !found { discard; }


    var out: FragOut;

    const LIGHT_POS = vec3f(1, 1, 1);
    let light_dir = normalize(LIGHT_POS - pos);
    out.col = vec4f(vec3f(0.8, 0.4, 0.5) * max(0, dot(light_dir, normal(pos))) + vec3f(0.1, 0.2, 0.3), 1);

    let clip_pos = uniforms.view_proj_mat * vec4f(pos, 1);
    out.depth_builtin = clip_pos.z / clip_pos.w;

    return out;
}


fn sdf(pos: vec3f) -> f32 {
    return length(pos) - 0.5;
}

fn normal(pos: vec3f) -> vec3f {
    const EPSILON = 1e-4;

    let sdf_at_pos = sdf(pos);
    return normalize(vec3f(
        sdf(pos + vec3f(EPSILON, 0, 0)) - sdf_at_pos,
        sdf(pos + vec3f(0, EPSILON, 0)) - sdf_at_pos,
        sdf(pos + vec3f(0, 0, EPSILON)) - sdf_at_pos,
    ));
}