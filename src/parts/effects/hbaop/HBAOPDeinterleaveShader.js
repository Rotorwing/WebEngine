const HBAOPDeinterleaveEffectShader = new ComputeShader("HBAOPDeinterleaveEffectShader",
/* glsl */ `

struct Params {
    near: f32,
    far: f32,
    _pad: vec2<f32>
};

@group(0) @binding(0) var depthTexture  : texture_depth_2d;
@group(0) @binding(1) var outLayers : texture_storage_2d_array<r32float, write>;
@group(0) @binding(2) var<uniform> params : Params;

fn linearize(d: f32) -> f32 {
    // standard Z; for reversed Z use near*far / (near + d*(far-near))
    return params.near * params.far / (params.far - d * (params.far - params.near));
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
    let qSize = textureDimensions(outLayers).xy;       // ceil(fullRes / 4)
    if (any(id.xy >= qSize)) { return; }

    let full = vec2<i32>(textureDimensions(depthTexture));
    let base = vec2<i32>(id.xy) * 4;

    for (var j = 0; j < 4; j++) {
        for (var i = 0; i < 4; i++) {
            let p = min(base + vec2<i32>(i, j), full - 1);   // clamp for non-multiple-of-4 sizes
            let z = linearize(textureLoad(depthTexture, p, 0));
            textureStore(outLayers, id.xy, j * 4 + i, vec4<f32>(z, 0., 0., 0.));
        }
    }
}
`);


HBAOPDeinterleaveEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "HBAO+ Deinterleave Bind Group Layout",
        entries: [
            BindGroupLayouts.TextureDepth2D(0, {'visibility':GPUShaderStage.COMPUTE}),
            BindGroupLayouts.TextureStorage2DArray(1, {'visibility':GPUShaderStage.COMPUTE}),
            BindGroupLayouts.Uniform(2, {'visibility':GPUShaderStage.COMPUTE})
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "HBAO+ Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(HBAOPDeinterleaveEffectShader);
