class HBAOAOEffectShader extends ComputeShader {
    constructor(label){
        super(label ?? "HBAOAOEffectShader",
/* glsl */ `

const NUM_DIRS = 16;

struct Params {
    vA: vec2f,
    vB: vec2f,
    view: mat4x4f,
    dirs: array<vec4f, NUM_DIRS>
};


fn viewSpace(coord: vec3<i32>) -> vec3f {
    let depth = textureLoad(depthTextureArray, coord.xy, coord.z).r;

    return vec3f((vec2f(coord.xy) * params.vA.xy + params.vB.xy) * depth, depth);

    // return vec3f(depth, depth, depth);
}

// @group(0) @binding(0) var renderSampler: sampler;


@group(0) @binding(0) var depthTextureArray: texture_storage_2d_array<r32float, read>;
@group(0) @binding(1) var normalTexture: texture_2d<f32>;
@group(0) @binding(2) var aoTextureArray: texture_storage_2d_array<r32float, write>;
@group(0) @binding(3) var<uniform> params: Params;

const NUM_STEPS = 8;
const stepSize = 2.2;
const R = 1.1; // radius of sampling disc
// const dirs = array<vec2f, NUM_DIRS>(
//     vec2f(1.0, 0.0),
//     vec2f(0.707106, 0.707106),
//     vec2f(0.0, 1.0),
//     vec2f(-0.707106, 0.707106),
//     vec2f(-1.0, 0.0),
//     vec2f(-0.707106, -0.707106),
//     vec2f(0.0, -1.0),
//     vec2f(0.707106, -0.707106)
// );

fn falloff(x: f32) -> f32 {
    return 1.0 - x;
}
fn fast_atan2(y:f32, x:f32) -> f32{
    let abs_x = abs(x);
    let abs_y = abs(y);
    let a = min(abs_x, abs_y) / max(abs_x, abs_y);
    let s = a * a;
    
    // 3rd-order Remez minimax polynomial on [0, 1]
    var r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
    
    // Unfold octants branchlessly
    if (abs_y > abs_x){ r = 1.57079637 - r; } // pi/2 - r
    if (x < 0.0){       r = 3.14159274 - r; } // pi - r
    if (y < 0.0){       r = -r;             }
    return r;
}

fn ultra_fast_atan2(y:f32, x:f32) -> f32{
    let abs_y = abs(y) + 1e-10; // prevents 0/0 NaN
    var r = (x - abs_y) / (x + abs_y);
    var angle = 0.785398163; // pi / 4
    if (x < 0.0) {
        r = (x + abs_y) / (abs_y - x);
        angle = 2.35619449; // 3 * pi / 4
    }
    angle += (0.1963 * r * r - 0.9817) * r;
    if(y < 0.0){
        return -angle;
    }else{
        return angle;
    }
}

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = vec2f(textureDimensions(depthTextureArray));
    var ao = 0.0;
    let layer = id.z;
    let ox = layer % 4u;
    let oy = layer / 4u;
    let coordHD = vec2<u32>(id.xy * 4u + vec2<u32>(ox, oy));

    let P = viewSpace(vec3<i32>(id.xyz));
    let Nw = textureLoad(normalTexture, coordHD.xy, 0).xyz;
    let view = mat3x3<f32>(params.view[0].xyz, params.view[1].xyz, params.view[2].xyz);
    // let Nv = params.view * vec4f(Nw, 1.0);
    var N = view * Nw;
    N.y = -1*N.y;
    N.x = -1*N.x;
    // N.z = -1*N.z;

    let dir = params.dirs[id.z].xy;
    // let tz = dot(N.xy, dir) / N.z; // ||N.xy||*||1|| * cos(Normal_2d vs dir) / N.z
    // let tangentAngle = -1.0 * atan(tz);  // surface tangent
    let V = normalize(P);
    let dir3 = vec3f(dir.x, -dir.y, 0.0);
    let e1 = normalize(dir3 - V*dot(dir3,V));
    let nx = dot(N, e1);
    let nz = max(dot(N, V), 0.0);
    let tangentAngle = -atan2(-nx,nz); // maybe a lut or something to speed up atan2?
    var prevH = tangentAngle;
    var horizonAngle = tangentAngle+0.001;

    var test = 0.0;
    for (var s = 1; s <= 5; s++) {
        var nc = vec2<i32>( vec2f(id.xy) + dir * f32(s) * stepSize );
        nc = clamp(nc, vec2<i32>(0), vec2<i32>(size) - vec2<i32>(1));
        let S = viewSpace(vec3<i32>(nc.x, nc.y, i32(id.z) ));      // sample, view-space
        let D = S - P;
        let dv = dot(D,V);
        let dp = length(D - V * dv);
        let h = -atan2(dv, dp);

        // test = f32(S.z);
        // let h  = -1.0* atan(D.z / length(D.xy));              // elevation angle
        test+=sin(h) - sin(prevH);//horizonAngle - h;//D.z / stepSize;//length(D.xy);
        if (h > horizonAngle && length(D) < R) {
            let shade = (sin(h) - sin(prevH)) * falloff(length(D)/R);
            // ao += shade*shade * sign(shade);
            ao+=shade;
            // ao = D.z / length(D.xy);
            //dot(N.xy, dir);
            horizonAngle = h;
            prevH = horizonAngle;
        }
        // ao=h;
        // test=prevH;
    }
    // ao = tz;
    // ao = clamp(dot(vec2f(N.x, 0), vec2f(1,0))/N.z, 0., 1.0);
    // ao = N.y;
    // ao = test;
    ao = 1. - (ao+0.0) / (NUM_DIRS);
    // ao = test;
    // if(f32(id.y)>size.y/2){ //bottom
    //     ao=tangentAngle;
    // }
    // if(f32(id.x)>size.x/2){ //right
    //     ao=-ao;
    // }

    // if(f32(id.x)>size.x/2){ //right
    //     ao=tangentAngle;
    // }
    // if(f32(id.y)>size.y/2){ //bottom
    //     ao=-ao;
    // }

    // ao=P.z;

    textureStore(aoTextureArray, id.xy, id.z, vec4<f32>(ao, 0, 0, 0));
    // textureStore(aoTextureArray, id.xy, id.z, vec4<f32>(f32(id.x)/size.x), 0.0, 0, 0.0));



    // return vec4f(hsv_to_rgb(vec3f(fract(depth*1.0), 0.8, 0.8)), 1.0);
    // return vec4f(hsv_to_rgb(vec3f(fract(P.z*0.1), 0.8, 0.8)), 1.0);
    // return vec4f(vec3f(depth*0.1), 1.0);
    // return vec4f(N, 1.0);
    // return vec4f(P.r, P.g, 0.0, 1.0);
    // return vec4f(ao, ao, ao, 1.0);
}
        `);
    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "HBAO+ AO Bind Group Layout",
            entries: [
                BindGroupLayouts.TextureStorage2DArray(0, {'visibility':GPUShaderStage.COMPUTE, 'storageTexture':{'access': 'read-only'}}),
                BindGroupLayouts.Texture2D(1, {'visibility':GPUShaderStage.COMPUTE}),
                BindGroupLayouts.TextureStorage2DArray(2, {'visibility':GPUShaderStage.COMPUTE}),
                BindGroupLayouts.Uniform(3, {'visibility':GPUShaderStage.COMPUTE})
            ]
        });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "HBAO+ AO Pipeline Layout",
            bindGroupLayouts: [
                this.localBindGroupLayout          // @group(0)
            ]
        });


    }
}

const defaultHBAOAOEffectShader = new HBAOAOEffectShader('defaultHBAOAOEffectShader');
ShaderStore.addShader(defaultHBAOAOEffectShader);


/*

fn viewSpace(coord: vec3<i32>) -> vec3f {
    // let size = vec2f(textureDimensions(depthTextureArray).xy);
    let depth = textureLoad(depthTextureArray, coord.xy, coord.z).r;
    // return  vec3f(vec2f(coord), depth);
    // let uv = vec2f(coord.xy) / size;
    // var ndc = vec3f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth);
    // // ndc.y *= -1.;
    // let p = params.invProj * vec4f(ndc, 1.0);
    // return p.xyz / p.w;

    // var ndc = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
    // ndc.y *= -1.;
    // let p = params.viewProjInv * vec4f(ndc, 1.0);
    // return vec3(ndc.x * depth / params.proj[0][0],
    //             ndc.y * depth / params.proj[1][1],
    //             depth); // Precompute this later

    return vec3f((vec2f(coord.xy) * params.vA.xy + params.vB.xy) * depth, depth);
}

*/