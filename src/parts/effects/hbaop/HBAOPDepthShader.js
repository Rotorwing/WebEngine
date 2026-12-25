class HBAOPDepthEffectShader extends EffectShader {
    constructor(label){
        super(label ?? "HBAOPDepthEffectShader",
/* glsl */ `

struct Params {
    near: f32,
    far: f32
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

@group(0) @binding(0) var depthTexture: texture_depth_2d;
@group(0) @binding(1) var<uniform> params: Params;

fn linearize(d: f32, near:f32, far:f32) -> f32 {
    // standard Z; for reversed Z use near*far / (near + d*(far-near))
    return near * far / (far - d * (far - near));
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(depthTexture));
    let depth = linearize(textureLoad(depthTexture, vec2i(input.uv*size), 0), params.near, params.far);
    return vec4(vec3(depth), 1.0);
}
        `);

        // deferredCompositeShader.addUniformRequirement("GlobalUniforms", 0, Float32Array, 16);
        // deferredCompositeShader.addUniformRequirement("uniformData", 1, Float32Array, 256 * 4); // 256 vec4s

        // hbaopDepthEffectShader.addTextureRequirement("renderResult", 0, true);


        this.pipelineSettings.fragment.targets = [
            {format: "r16float"},
        ];
        this.pipelineSettings.depthStencil = undefined;
    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "HBAO+ Depth Bind Group Layout",
            entries: [
                BindGroupLayouts.TextureDepth2D(0),
                BindGroupLayouts.Uniform(1)
            ]
        });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "HBAO+ Depth Pipeline Layout",
            bindGroupLayouts: [
                this.localBindGroupLayout          // @group(0)
            ]
        });


    }
}

const defaultHBAOPDepthEffectShader = new HBAOPDepthEffectShader('defaultHBAOPDepthEffectShader')

ShaderStore.addShader(defaultHBAOPDepthEffectShader);
