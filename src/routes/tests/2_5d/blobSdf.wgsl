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

    var ndc_ray_dir: vec4f;
    var pos: vec3f;

    if bool(uniforms.ortho) {
        ndc_ray_dir = vec4f(0, 0, -1, 0);
        pos = (uniforms.view_inv_mat * vec4f(uv_square * uniforms.ortho_height_y / 2, 0, 1)).xyz;
    }
    
    else {
        ndc_ray_dir = vec4f(uv_square * tan(uniforms.fov_y / 2), -1, 0);
        pos = uniforms.view_inv_mat[3].xyz;
    }


    let ray_dir = normalize((uniforms.view_inv_mat * ndc_ray_dir).xyz);


    const N_RAYMARCH_STEPS = 64u;
    
    var found = false;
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

    let light_diff = LIGHT_POS - pos;
    let light_dist_sq = dot(light_diff, light_diff);
    let light_dist = sqrt(light_dist_sq);
    let light_dir = light_diff / light_dist;

    let light_col = vec3f(5, 2, 0.5) * max(0, dot(light_dir, normal(pos))) / light_dist_sq + vec3f(0.1, 0.15, 0.3);
    let reinhardt = light_col / (1 + light_col);
    let col = pow(reinhardt, vec3f(1/2.2));

    out.col = vec4f(col, 1);

    let clip_pos = uniforms.view_proj_mat * vec4f(pos, 1);
    out.depth_builtin = clip_pos.z / clip_pos.w;

    return out;
}


fn sdf(pos: vec3f) -> f32 {
    return length(pos) - 1;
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