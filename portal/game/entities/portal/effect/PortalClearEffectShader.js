class PortalClearEffectShader extends EffectShader{
    constructor(label){
        super(label ?? "portalClearEffectShader",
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
    out.position = vec4f(uv * 2.0 - 1.0, 1.0, 1.0);
    out.uv = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space
    return out;
}

        `);

        this.pipelineSettings.depthStencil = {
            format: 'depth24plus-stencil8',
            depthWriteEnabled: true,
            depthCompare: 'always',

            stencilFront: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },
            // stencilBack: {
            // compare: 'always',
            // failOp: 'keep',
            // depthFailOp: 'keep', // depth test fails aka volume extends past mesh
            // passOp: 'decrement-wrap',
            // },
        };
        if(this.pipelineSettings.fragment){
            delete this.pipelineSettings.fragment;
        }

    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "Output Bind Group Layout",
            entries: [
                BindGroupLayouts.Texture2D(0)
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

// outputEffectShader.addTextureRequirement("renderResult", 0, true);


// outputEffectShader.pipelineSettings.fragment.targets = [
//     {format: "bgra8unorm"}, // Need to get this from engine
// ];

const defaultPortalClearEffectShader = new PortalClearEffectShader('defaultPortalClearEffectShader');

ShaderStore.addShader(defaultPortalClearEffectShader);
