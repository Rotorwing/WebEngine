class HBAOPBlendEffectShader extends EffectShader {
    constructor(label){
        super(label ?? "HBAOPBlendEffectShader",
/* glsl */ `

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
@group(0) @binding(0) var colorTexture: texture_2d<f32>;
@group(0) @binding(1) var aoTexture: texture_2d<f32>;
// @group(0) @binding(1) var inputSampler: sampler;

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    // let color = textureSampleLevel(colorTexture, inputSampler, newUV, 0.0).r;
    // let ao = textureSampleLevel(aoTexture, inputSampler, newUV, 0.0).r;
    let sizeColor = vec2f(textureDimensions(colorTexture));
    let sizeAO = vec2f(textureDimensions(aoTexture));
    let color = textureLoad(colorTexture, vec2i(input.uv * sizeColor), 0);
    var ao = textureLoad(aoTexture, vec2i(input.uv * sizeAO), 0).r;

    const aoGain = 15.0;
    ao = ao*(1.0+aoGain+0.002)-(aoGain);
    // ao = ao*2-1;
    // return vec4f(vec3(ao), 1.0);
    // return vec4f(vec3(ao*3.8), 1.0);
    // return vec4f(vec3(ao*ao*ao), 1.0);
    return vec4f(color.rgb*vec3(ao), 1.0);
}
        `);

        this.pipelineSettings.fragment.targets = [
            {format: "rgba16float"},
        ]
        this.pipelineSettings.depthStencil = undefined;

    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "HBAO+ Blur Bind Group Layout",
            entries: [
                BindGroupLayouts.Texture2D(0),
                // BindGroupLayouts.Sampler(1),
                BindGroupLayouts.Texture2D(1),
            ]
        });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "HBAO+ Blur Pipeline Layout",
            bindGroupLayouts: [
                this.localBindGroupLayout          // @group(0)
            ]
        });


    }
}

const defaultHBAOPBlendEffectShader = new HBAOPBlendEffectShader('defaultHBAOPBlendEffectShader');
ShaderStore.addShader(defaultHBAOPBlendEffectShader);