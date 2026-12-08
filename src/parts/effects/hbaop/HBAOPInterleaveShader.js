const HBAOPInterleaveEffectShader = new EffectShader("HBAOPInterleaveEffectShader",
/* glsl */ `

struct Params {
    size: vec2<f32>,
    _pad: vec2<f32>
};

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) uv : vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    // vi = 0,1,2  ->  uv = (0,0), (2,0), (0,2)
    let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));

    var out: VertexOutput;
    out.position = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
    out.uv = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space
    return out;
}

/* FRAGMENT */

// @group(0) @binding(0) var renderSampler: sampler;
@group(0) @binding(0) var aoTextureArray: texture_storage_2d_array<r32float, read>;
@group(0) @binding(1) var<uniform> params : Params;

fn loadAO(p: vec2<i32>) -> f32 {
    let layer = (p.x & 3) + 4 * (p.y & 3);
    return textureLoad(aoTextureArray, p >> vec2<u32>(2u), layer).r;
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(aoTextureArray));
    let coord = vec2i(input.uv * size*4);

    let ao = loadAO(coord);
    return vec4f(vec3(ao), 1.0);
}
`);

HBAOPInterleaveEffectShader.pipelineSettings.fragment.targets = [
    {format: "r16float"},
]
HBAOPInterleaveEffectShader.pipelineSettings.depthStencil = undefined;

HBAOPInterleaveEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "HBAO+ Interleave Bind Group Layout",
        entries: [
            BindGroupLayouts.TextureStorage2DArray(0, {'storageTexture':{'access': 'read-only'}}),
            BindGroupLayouts.Uniform(1)
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "HBAO+ Interleave Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(HBAOPInterleaveEffectShader);