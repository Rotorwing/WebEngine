const hbaopDepthEffectShader = new EffectShader("hbaopDepthEffectShader",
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

@group(0) @binding(1) var outLayers : texture_storage_2d_array<r32float, write>;
@group(0) @binding(1) var<uniform> params: Params;

fn LinearizeDepth(depth:f32, near:f32, far:f32) -> f32 {
    let z = depth * 2.0 - 1.0; // convert [0, 1] to NDC [-1, 1]
    return (2.0 * near * far) / (far + near - z * (far - near));
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(deferredTargetD));
    let depth = LinearizeDepth(textureLoad(depthTexture, vec2i(input.uv*size), 0), camera.near, camera.far);
}
`);

// deferredCompositeShader.addUniformRequirement("GlobalUniforms", 0, Float32Array, 16);
// deferredCompositeShader.addUniformRequirement("uniformData", 1, Float32Array, 256 * 4); // 256 vec4s

// hbaopDepthEffectShader.addTextureRequirement("renderResult", 0, true);


hbaopDepthEffectShader.pipelineSettings.fragment.targets = [
    {format: "r16float"},
];
hbaopDepthEffectShader.pipelineSettings.depthStencil = undefined;

hbaopDepthEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "HBAO+ AO Bind Group Layout",
        entries: [
            BindGroupLayouts.TextureStorage2DArray(0, {'access': "read-only"}),
            BindGroupLayouts.Uniform(1)
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "HBAO+ AO Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(hbaopDepthEffectShader);
