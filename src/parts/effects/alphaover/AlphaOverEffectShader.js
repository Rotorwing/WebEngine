class AlphaOverEffectShader extends EffectShader{
    constructor(label){
        super(label ?? "alphaOverEffectShader",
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
@group(0) @binding(0) var baseTexture: texture_2d<f32>;
@group(0) @binding(1) var topTexture: texture_2d<f32>;

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let baseSize = vec2f(textureDimensions(baseTexture));
    let topSize = vec2f(textureDimensions(topTexture));
    let baseColor = textureLoad(baseTexture, vec2i(input.uv * baseSize), 0);
    let topColor = textureLoad(topTexture, vec2i(input.uv * topSize), 0);

    let finalColor = mix(baseColor.rgb, topColor.rgb, topColor.a);

    return vec4f(finalColor, 1.0);
}
        `);

        this.pipelineSettings.depthStencil = undefined;

        this.pipelineSettings.fragment.targets = [
            {format: "rgba16float"},
        ];

    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "Output Bind Group Layout",
            entries: [
                BindGroupLayouts.Texture2D(0),
                BindGroupLayouts.Texture2D(1)
            ]
        });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Output Pipeline Layout",
            bindGroupLayouts: [
                this.localBindGroupLayout          // @group(0)
            ]
        });
    }
}

// deferredCompositeShader.addUniformRequirement("GlobalUniforms", 0, Float32Array, 16);
// deferredCompositeShader.addUniformRequirement("uniformData", 1, Float32Array, 256 * 4); // 256 vec4s

// TonemapEffectShader.addTextureRequirement("renderResult", 0, true);




const defaultAlphaOverEffectShader = new AlphaOverEffectShader('defaultAlphaOverEffectShader');

ShaderStore.addShader(defaultAlphaOverEffectShader);
