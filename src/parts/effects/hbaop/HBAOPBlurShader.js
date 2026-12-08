const HBAOPBlurEffectShader = new EffectShader("HBAOPBlurEffectShader",
/* glsl */ `

// struct Params {
//     dir: vec2<f32>,
//     _pad: vec2<f32>
// };

struct VertexInput {
    @builtin(vertex_index) vi: u32,
    @builtin(instance_index) index: u32
}

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) uv : vec2<f32>,
    @location(2) dir : vec2<f32>,
};

const dirs = array<vec2f,2>(
    vec2f(1.,0.),
    vec2f(0.,1.)
);

@vertex
fn vs_main(input : VertexInput) -> VertexOutput {
    // vi = 0,1,2  ->  uv = (0,0), (2,0), (0,2)
    let uv = vec2f(f32((input.vi << 1u) & 2u), f32(input.vi & 2u));

    var out: VertexOutput;
    out.position = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
    out.uv = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space

    out.dir = dirs[input.index];
    return out;
}

/* FRAGMENT */

// @group(0) @binding(0) var renderSampler: sampler;
@group(0) @binding(0) var inputTexture: texture_2d<f32>;
@group(0) @binding(1) var inputSampler: sampler;
// @group(0) @binding(2) var<uniform> params : Params;

const weights = array<f32,5>(
    0.22702703,
    0.19459459,
    0.12162162,
    0.05405405,
    0.01621622
);


@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(inputTexture));
    let coord = vec2i(input.uv * size);
    let newUV = (vec2f(coord)+vec2f(0.5))/size;
    let color = textureSampleLevel(inputTexture, inputSampler, newUV, 0.0).r;

    let texel = input.dir / size;
    var result = 0.0;//textureSampleLevel(inputTexture, inputSampler, input.uv, 0.0).r * weights[0];

    for (var i = 1; i < 5; i++) {
        let offset = texel * 2.0 * (f32(i)+0.5);
        result += textureSampleLevel(inputTexture, inputSampler, input.uv+offset, 0.0).r * weights[i];
        result += textureSampleLevel(inputTexture, inputSampler, input.uv-offset, 0.0).r * weights[i];
    }

    return vec4f(vec3f(result), 1.0);
}
`);

HBAOPBlurEffectShader.pipelineSettings.fragment.targets = [
    {format: "r16float"},
]
HBAOPBlurEffectShader.pipelineSettings.depthStencil = undefined;

HBAOPBlurEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "HBAO+ Blur Bind Group Layout",
        entries: [
            BindGroupLayouts.Texture2D(0),
            BindGroupLayouts.Sampler(1),
            // BindGroupLayouts.Uniform(2)
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "HBAO+ Blur Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(HBAOPBlurEffectShader);