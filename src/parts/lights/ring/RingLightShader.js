class RingLightShader extends LightEffectShader {
    constructor(label){
        super(label ?? "ringLightShader",
/* glsl */ `

struct GlobalUniforms {
    viewProj: mat4x4f,
    viewProjInv: mat4x4f,
};

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) uv : vec2<f32>,
    @location(2) @interpolate(flat) offset : u32,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32, @builtin(instance_index) offset: u32) -> VertexOutput {
    // vi = 0,1,2  ->  uv = (0,0), (2,0), (0,2)
    let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));

    var out: VertexOutput;
    out.position = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
    out.uv = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space
    out.offset = offset;
    return out;
}

/* FRAGMENT */

// struct FragmentOutput {
//     @location(0) renderOutput: vec4f,
// };
struct FragmentUniforms {
    lightDirection: vec3f,
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(0) @binding(1) var<storage, read> uniformData: array<vec4<f32>>;

// @group(1) @binding(0) var<uniform> fragmentUniforms: FragmentUniforms;

@group(1) @binding(0) var deferred0Texture: texture_2d<f32>;
@group(1) @binding(1) var deferred0Sampler: sampler;

@group(1) @binding(2) var deferred1Texture: texture_2d<f32>;
@group(1) @binding(3) var deferred1Sampler: sampler;

@group(1) @binding(4) var deferred2Texture: texture_2d<f32>;
@group(1) @binding(5) var deferred2Sampler: sampler;

@group(1) @binding(6) var deferredTargetD: texture_depth_2d;

// fn worldPosFromDepth(coord: vec2i, depth: f32) -> vec3f {
//   let size = vec2f(textureDimensions(deferredTargetD));
//   let uv = (vec2f(coord) + 0.5) / size;
//   // WebGPU NDC: x,y in [-1,1] with +Y up, z in [0,1]. Pixel Y runs down, so flip it.
//   let ndc = vec3f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth);
//   let p = globalUniforms.viewProjInv * vec4f(ndc, 1.0);
//   return p.xyz / p.w;
// }

fn lightRangeCutoff(r: f32, range: f32) -> f32 {
    let cut = 0.85 * range;
    return saturate(mix(1.0, 0.0, (r - cut) / (range - cut)));
}

fn worldPosFromDepth(uv: vec2f, depth: f32) -> vec3f {
  let ndc = vec3f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth);
  let p = globalUniforms.viewProjInv * vec4f(ndc, 1.0);
  return p.xyz / p.w;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    // let coord = vec2i(input.uv.xy);
    
    let deferred0Color = textureSample(deferred0Texture, deferred0Sampler, input.uv);
    let deferred1Color = textureSample(deferred1Texture, deferred1Sampler, input.uv);
    let deferred2Color = textureSample(deferred2Texture, deferred2Sampler, input.uv);
    let size = vec2f(textureDimensions(deferredTargetD));
    let depth = textureLoad(deferredTargetD, vec2i(input.uv * size), 0);

    // let lightPositionW = uniformData[input.offset + 0];
    // let lightColor = uniformData[input.offset + 1].xyz;
    // let lightIntensity = uniformData[input.offset + 1].w;


    let lightPositionW = uniformData[input.offset + 3].xyz;
    let lightNormalW = uniformData[input.offset + 4].xyz;
    let lightUpW = uniformData[input.offset + 5].xyz;
    let lightRightW = cross(lightUpW, lightNormalW);
    let lightShape = uniformData[input.offset + 6].xy;
    let lightColor = uniformData[input.offset + 7].xyz;
    let lightIntensity = uniformData[input.offset + 7].w;
    let range = uniformData[input.offset + 8].x;

    let positionW = worldPosFromDepth(input.uv, depth);

    let diffuseColor = deferred0Color.rgb;
    let normalColor = deferred1Color.rgb;

    let toPoint = positionW - lightPositionW;
    let onPlane = toPoint - dot(toPoint, lightNormalW)*lightNormalW;
    let planeDir = normalize(onPlane);
    // let planeDir = normalize(vec3f(toPoint.x, 0, toPoint.z));
    let planeSpace = vec2f(dot(planeDir, lightRightW), dot(planeDir, lightUpW));
    let ellipseSpace =  planeSpace / lightShape;

    let planeSpaceRim = planeSpace / sqrt(dot(ellipseSpace, ellipseSpace));

    let rimPoint = (
        lightPositionW + 
        planeSpaceRim.x * lightRightW +
        planeSpaceRim.y * lightUpW
    );
    // let rimPoint = planeDir+lightPositionW;
    let toRimPoint = rimPoint - positionW;
    let lightDistance = max(length(toRimPoint), 0.1); // prevent blow-out
    let lightDir = normalize(toRimPoint);
    // let lightDistance = length(toPoint);
    // let lightDir = normalize(-toPoint);

    let intensity = lightRangeCutoff(lightDistance, range) * lightIntensity / (lightDistance * lightDistance);

    var a_normal = normalize(normalColor);//normalize(normalColor * 2.0 - 1.0);
    var l = max(dot(a_normal, lightDir) * 0.5 + 0.8, 0.0);

    
    let lighting = lightColor * intensity * l;
    // let lighting = lightColor;

    var finalColor = vec4f(diffuseColor * lighting, 1.0);
    // finalColor.rgb = lightColor;
    
    // return vec4f(deferred0Color.rgb, 1.0);
    // return mix(vec4f(deferred0Color.rgb, 1.0), vec4f(deferred1Color.rgb, 1.0), step(0.1, input.uv.x));
    // return vec4f(vec3f(positionW), 1.0);
    // return vec4(lightColor*0.3, 1.0);
    return finalColor;
}
        `);
    }
}

const defaultRingLightShader = new RingLightShader('defaultRingLightShader');

ShaderStore.addShader(defaultRingLightShader);
