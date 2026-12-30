class PortalDebugEffectShader extends EffectShader{
    constructor(label){
        super(label ?? "portalDebugEffectShader",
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


@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {

    
    return vec4f(1.0,0,0.5, 1.0);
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
            stencilBack: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },
        };

        this.pipelineSettings.fragment.targets = [
            {
                format: "rgba16float",
                blend: {
                    color: { srcFactor: "one", dstFactor: "one", operation: "add" },
                    alpha: { srcFactor: "one", dstFactor: "one", operation: "add" },
                },
            },
        ];

    }

    onBuildPipeline(engine){
        const device = engine.device;

        // this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        //     label: "Portal Debug Bind Group Layout",
        //     entries: [
        //     ]
        // });

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Portal Debug Pipeline Layout",
            bindGroupLayouts: [
                // this.localBindGroupLayout          // @group(0)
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

const defaultPortalDebugEffectShader = new PortalDebugEffectShader('defaultPortalDebugEffectShader');

ShaderStore.addShader(defaultPortalDebugEffectShader);
