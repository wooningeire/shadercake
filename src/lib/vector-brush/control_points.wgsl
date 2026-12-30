override canvasWidth: f32;
override canvasHeight: f32;

struct VertOut {
    @builtin(position) position: vec4f,
    @location(0) corner: vec2f,

    // 0: vertex (square)
    // 1: handle (circle)
    // 2: line from vertex to handle
    // 3: indicator of a control point that will be moved/inserted
    // 4: indicator of a stroke that will be moved
    @location(1) @interpolate(flat) which_part: u32,
}

@vertex
fn vert(
    @builtin(vertex_index) index: u32,
    @location(0) pair: vec4f,
) -> VertOut {
    let vertex = pair.xy;
    let handle = pair.zw;
    let which_part = index / 4u;

    let uv = vec2f(f32(index & 1u), f32((index >> 1u) & 1u));
    let corner = 2 * uv - 1;
    var pixel = vertex + corner * 3.5;


    if (which_part == 0u) {
        let delta = handle - vertex;
        let normal = vec2f(-delta.y, delta.x) / max(length(delta), 0.001);
        pixel = mix(vertex, handle, uv.x) + normal * corner.y * 0.75;
    }
    
    else if (which_part == 1u) {
        pixel = handle + corner * 3;
    }
    
    else if (which_part == 3u) {
        pixel = vertex + corner * 8;
    }
    
    else if (which_part == 4u) {
        let delta = handle - vertex;
        let tangent = select(vec2f(1, 0), delta / max(length(delta), 0.001), length(delta) > 0.001);
        let normal = vec2f(-tangent.y, tangent.x);
        pixel = mix(vertex, handle, uv.x) + (normal * corner.y + tangent * corner.x) * 1.5;
    }

    let position = pixel / vec2f(canvasWidth, canvasHeight) * vec2f(2, -2) + vec2f(-1, 1);
    return VertOut(vec4f(position, 0, 1), corner, which_part);
}

@fragment
fn controlPoint(in: VertOut) -> @location(0) vec4f {
    if (in.which_part == 3u) {
        let radius = length(in.corner) * 8;
        if (radius < 4.5 || radius > 8) {
            discard;
        }

        if (radius < 5.25 || radius > 7.25) {
            return vec4f(0.1, 0.08, 0.02, 1);
        }
    }

    if (in.which_part >= 3u) {
        return vec4f(1, 0.9, 0.25, 1);
    }

    if (in.which_part == 2u) {
        return vec4f(1, 0.3, 0.1, 1);
    }

    if (in.which_part == 1u && length(in.corner) > 1) {
        discard;
    }

    return vec4f(0.2, 0.9, 1, 1);
}
