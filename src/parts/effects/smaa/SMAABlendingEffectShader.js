const SMAABlendingEffectShader = new EffectShader("SMAABlendingEffectShader",
/* glsl */ `

const MAX_SEARCH_STEPS: u32 = 16;
const MAX_SEARCH_STEPS_DIAG: u32 = 8;
const CORNER_ROUNDING: u32 = 25;
const LOCAL_CONTRAST_ADAPTATION_FACTOR: f32 = 2.0;

const AREATEX_MAX_DISTANCE: f32 = 16.0;
const AREATEX_MAX_DISTANCE_DIAG: f32 = 20.0;
const AREATEX_PIXEL_SIZE: vec2f = vec2f(1.0 / 160.0, 1.0 / 560.0);
const AREATEX_SUBTEX_SIZE: f32 = (1.0 / 7.0);
const SEARCHTEX_SIZE: vec2f = vec2f(66.0, 33.0); 
const SEARCHTEX_PACKED_SIZE: vec2f = vec2f(64.0, 16.0); 
const CORNER_ROUNDING_NORM: f32 = f32(CORNER_ROUNDING) / 100.0;


const SIZE = vec2f(530.0, 482.0);
// const screen: vec4f = vec4f(vec2f(1.0)/SIZE, SIZE);
struct Screen {
    inv_size: vec2f,
    size: vec2f,
};
@group(0) @binding(0) var<uniform> screen: Screen;

// THIS REALLY NEEDS TO BE A UNIFORM
// const screen: vec4f = vec4f(1.0/1280.0, 1.0/720.0, 1.0/1280.0, 1.0/720.0); // x=1/width, y=1/height, z=width, w=height

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) texcoord : vec2<f32>,
    @location(2) offset : vec4<f32>,
    // @location(2) pixcoord : vec2<f32>,
    // @location(3) offset0: vec4f,
    // @location(4) offset1: vec4f,
    // @location(5) offset2: vec4f,
};


// fn edgeDetectionVS(texcoord: vec2f) -> array<vec4f, 3> {
//     var offset: array<vec4f, 3>;
//     offset[0] = fma(screen.inv_size.xyxy, vec4f(-1.0, 0.0, 0.0, -1.0), texcoord.xyxy); // texcoord + [(-1, 0), (0, -1)]
//     offset[1] = fma(screen.inv_size.xyxy, vec4f( 1.0, 0.0, 0.0,  1.0), texcoord.xyxy); // texcoord + [(1, 0), (0, 1)]
//     offset[2] = fma(screen.inv_size.xyxy, vec4f(-2.0, 0.0, 0.0, -2.0), texcoord.xyxy); // texcoord +  [(-2, 0), (0, -2)]
//     return offset;
// }

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    // vi = 0,1,2  ->  uv = (0,0), (2,0), (0,2)
    let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));

    var out: VertexOutput;
    out.position = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
    out.texcoord = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space
    out.offset = screen.inv_size.xyxy * vec4f(1.0, 0.0, 0.0, 1.0) + out.texcoord.xyxy; // offset for sampling neighbors
    // out.pixcoord = out.texcoord * screen.size; // pixel coordinates in the render target
    // // var offset = edgeDetectionVS(out.uv);
    // out.offset0 = screen.inv_size.xyxy * vec4(-0.25, -0.125,  1.25, -0.125) + out.texcoord.xyxy;
    // out.offset1 = screen.inv_size.xyxy * vec4(-0.125, -0.25, -0.125,  1.25) + out.texcoord.xyxy;
    // out.offset2 = screen.inv_size.xyxy * vec4(-2.0, 2.0, -2.0, 2.0) * f32(MAX_SEARCH_STEPS) + vec4f(out.texcoord.xy, out.texcoord.xy);
    return out;
}

/* FRAGMENT */

// @group(0) @binding(0) var renderSampler: sampler;
@group(0) @binding(1) var colorTexture: texture_2d<f32>;
@group(0) @binding(2) var colorSampler: sampler;

@group(0) @binding(3) var blendTexture: texture_2d<f32>;
@group(0) @binding(4) var blendSampler: sampler;


// fn SMAAGatherNeighbors(texcoord: vec2f, txture: texture_2d<f32>, s: sampler) -> vec3f {
//     return textureGather(0, texture, s, texcoord - vec2f(-0.5, -0.5) * screen.inv_size).grb;
// }

// fn SMAACalculatePredicatedThreshold(texcoord: vec2f, txture: texture_2d<f32>, s: sampler) -> f32 {
//     let neighbors = SMAAGatherNeighbors(texcoord, txture, s);
//     let delta = abs(neighbors.xx - neighbors.yz);
//     let edges = step(vec2f(PREDICATION_THRESHOLD), delta);
//     return PREDICATION_SCALE * THRESHOLD * (1.0 - PREDICATION_STRENGTH * edges);
// }

fn movc2(cond: vec2<bool>, dest: ptr<function, vec2f>, src: vec2f) {
    if (cond.x) {
        (*dest).x = src.x;
    }
    if (cond.y) {
        (*dest).y = src.y;
    }
}
fn movc4(cond: vec4<bool>, dest: ptr<function, vec4f>, src: vec4f) {
    if (cond.x) {
        (*dest).x = src.x;
    }
    if (cond.y) {
        (*dest).y = src.y;
    }
    if (cond.z) {
        (*dest).z = src.z;
    }
    if (cond.w) {
        (*dest).w = src.w;
    }
}

fn neighborhoodBlendingPS(texcoord: vec2f,
                         offset: vec4f,
                         colorTex: texture_2d<f32>, colorSamp: sampler,
                         blendTex: texture_2d<f32>, blendSamp: sampler) -> vec4f {
    var a:vec4f;

    a.x = textureSampleLevel(blendTex, blendSamp, offset.xy, 0.0).a; // Right
    a.y = textureSampleLevel(blendTex, blendSamp, offset.zw, 0.0).g; // Top
    a.wz = textureSampleLevel(blendTex, blendSamp, texcoord, 0.0).xz; // Bottom / Left

    if(dot(a, vec4f(1.0)) < 1e-5) {
        // return vec4f(0.0);
        return textureSampleLevel(colorTex, colorSamp, texcoord, 0.0);// * 0.1;
    } else {
        var h = max(a.x, a.z) > max(a.y, a.w); // max(horizontal) > max(vertical)

        // Calculate the blending offsets:
        var blendingOffset = vec4f(0.0, a.y, 0.0, a.w);
        var blendingWeight = a.yw;

        movc4(vec4<bool>(h), &blendingOffset, vec4f(a.x, 0.0, a.z, 0.0));
        movc2(vec2<bool>(h), &blendingWeight, a.xz);
        blendingWeight /= dot(blendingWeight, vec2f(1.0));

        // Calculate the texture coordinates:
        var blendingCoord: vec4f = texcoord.xyxy + (blendingOffset * vec4f(screen.inv_size, -screen.inv_size));

        // We exploit bilinear filtering to mix current pixel with the chosen
        // neighbor:
        var color = blendingWeight.x * textureSampleLevel(colorTex, colorSamp, blendingCoord.xy, 0.0);
        color += blendingWeight.y * textureSampleLevel(colorTex, colorSamp, blendingCoord.zw, 0.0);

        // return vec4f(blendingWeight.x, blendingWeight.y, 0.0, 1.0);
        // return blendingOffset;
        // return vec4f(blendingWeight.x, blendingWeight.y, 0.0, 0.0);
        // return textureSampleLevel(colorTex, colorSamp, texcoord, 0.0) * 0.1 + vec4f(blendingOffset.xy * blendingWeight.x + blendingOffset.zw * blendingWeight.y, 0.0, 1.0);
        // return textureSampleLevel(colorTex, colorSamp, texcoord, 0.0) * 0.5 + vec4f(blendingOffset.x, blendingWeight.y, 0.0, 1.0)*0.2;
        return color;
    }
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    var texcoord = input.texcoord;
    // var pixcoord = input.pixcoord;
    var offset = input.offset;

    // var colorTest = textureSampleLevel(colorTexture, colorSampler, texcoord, 0.0);
    // var blendTest = textureSampleLevel(blendTexture, blendSampler, texcoord, 0.0);

    // return colorTest+vec4f(blendTest.xz, 0.0, 1.0);

    var color = neighborhoodBlendingPS(texcoord, offset, colorTexture, colorSampler, blendTexture, blendSampler);
    return color;
}
`);

SMAABlendingEffectShader.pipelineSettings.fragment.targets = [
    {format: "rgba16float"},
]
SMAABlendingEffectShader.pipelineSettings.depthStencil = undefined;

SMAABlendingEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "SMAA Blending Bind Group Layout",
        entries: [
            {
                binding: 0, // uniforms
                visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                buffer: { type: "uniform" }
            },
            {
                binding: 1, // colorTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
            {
                binding: 2, // colorSampler
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
            },
            {
                binding: 3, // blendTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
            {
                binding: 4, //blendSampler
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
            },
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "SMAA Blending Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(SMAABlendingEffectShader);