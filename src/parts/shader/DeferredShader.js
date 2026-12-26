class DeferredShader extends Shader {
    constructor(label){
        super(label ?? "deferredShader",
/* glsl */ `
struct GlobalUniforms {
    viewProj: mat4x4f,
    viewProjInv: mat4x4f,
};

// struct VertexUniforms {
//     viewProj: mat4x4f,
//     // viewProjInv: mat4x4f,
// };



@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(0) @binding(1) var<storage, read> uniformData: array<vec4f>;
// @group(1) @binding(0) var<uniform> vsUniforms: VSUniforms;

struct VertexInput {
    @location(0) position: vec3f,
    @location(1) normal: vec3f,
    @location(2) texcoord: vec2f,
    @builtin(instance_index) offset: u32
};
struct VertexOutput {
    @builtin(position) position : vec4f,
    @location(0) normal: vec3f,
    @location(1) UV : vec2<f32>,
    @location(2) worldPosition: vec4f,
    @location(3) uniform0: vec4f,
    @location(4) uniform1: vec4f,
    @location(5) uniform2: vec4f,
    @location(6) uniform3: vec4f,
    @location(7) uniform4: vec4f,
};


@vertex
fn vs_main(input: VertexInput) -> VertexOutput {

    // var offset : u32 = 16u; // This will be set based on the instance index to get rid of 256 blocks
    var offset : u32 = input.offset; // Each instance has 6 vec4s (24 floats) of uniform data
    // Manually reconstruct the matrix from 4 vec4s starting at the offset
    let world = mat4x4<f32>(
        uniformData[offset + 0],
        uniformData[offset + 1],
        uniformData[offset + 2],
        uniformData[offset + 3],
        // vec4f(0., 0., 0., 1.0)
    );

    let worldNormal = mat3x3<f32>(
        uniformData[offset + 4].xyz,
        uniformData[offset + 5].xyz,
        uniformData[offset + 6].xyz,
    );

    let materialOffset = i32(uniformData[offset + 7].x);

    // materialUniforms.emissiveTextureTransform = uniformData[materialOffset + 5].xyzw
    // materialUniforms.ambientOcclusionTextureTransform = uniformData[materialOffset + 6].xyzw
    
    // Get more uniform data if needed, for example, a color
    // let extraColor = uniformData[offset + 4]; 
    
    var output: VertexOutput;
    output.worldPosition = world * vec4(input.position,1.0);
    output.position = globalUniforms.viewProj * output.worldPosition;
    output.normal = worldNormal * input.normal;
    output.UV = input.texcoord;


    output.uniform0 = uniformData[materialOffset + 0].xyzw;
    output.uniform1 = uniformData[materialOffset + 1].xyzw;
    output.uniform2 = uniformData[materialOffset + 2].xyzw;
    output.uniform3 = uniformData[materialOffset + 3].xyzw;
    output.uniform4 = uniformData[materialOffset + 4].xyzw;

    return output;
}

/* FRAGMENT */

struct FragmentOutput {
    @location(0) deferredTarget0: vec4f,
    @location(1) deferredTarget1: vec4f,
    @location(2) deferredTarget2: vec4f,
};

// @group(1) @binding(0) var<uniform> fragmentUniforms: FragmentUniforms;

@group(1) @binding(0) var diffuseTexture: texture_2d<f32>;
@group(1) @binding(1) var diffuseSampler: sampler;

@group(1) @binding(2) var normalTexture: texture_2d<f32>;
@group(1) @binding(3) var normalSampler: sampler;

@group(1) @binding(4) var roughnessTexture: texture_2d<f32>;
@group(1) @binding(5) var roughnessSampler: sampler;

fn cotangent_frame(normal: vec3f, position: vec3f, uv: vec2f, tangentSpaceParams: vec2f) -> mat3x3f {
    // Compute the partial derivatives of the position and UV coordinates
    let dp1 = dpdx(position);
    let dp2 = dpdy(position);
    let duv1 = dpdx(uv);
    let duv2 = dpdy(uv);
    let dp2perp = cross(dp2, normal);
    let dp1perp = cross(normal, dp1);
    var tangent = dp2perp * duv1.x + dp1perp * duv2.x;
    var bitangent = dp2perp * duv1.y + dp1perp * duv2.y;
    tangent *= tangentSpaceParams.x;
    bitangent *= tangentSpaceParams.y;
    let det = max(dot(tangent, tangent), dot(bitangent, bitangent));
    let invMax = select(inverseSqrt(det), 0.0, det == 0.0);
    return mat3x3f(tangent * invMax, bitangent * invMax, normal);
}

fn perturbNormalBase(TBN: mat3x3f, normal: vec3f, scale: f32) -> vec3f {
    let _normal = normalize(normal * vec3f(scale, scale, 1.0));
    return normalize(TBN * _normal);
}

fn applyTransform(uv:vec2<f32>, transform:vec4f) -> vec2<f32>{
    return uv * transform.zw + transform.xy;
}

struct MaterialUniforms {
    diffuseFactor: vec3f,
    roughnessFactor: f32,
    emissiveFactor: vec3f,
    metalnessFactor: f32,
    diffuseTextureTransform: vec4f,
    roughnessTextureTransform: vec4f,
    normalTextureTransform: vec4f
}

@fragment
fn fs_main(input: VertexOutput) -> FragmentOutput {

    var materialUniforms: MaterialUniforms;
    materialUniforms.diffuseFactor = input.uniform0.rgb;
    materialUniforms.roughnessFactor = input.uniform0.a;
    materialUniforms.emissiveFactor = input.uniform1.rgb;
    materialUniforms.metalnessFactor = input.uniform1.a;

    materialUniforms.diffuseTextureTransform = input.uniform2.xyzw;
    materialUniforms.roughnessTextureTransform = input.uniform3.xyzw;
    materialUniforms.normalTextureTransform = input.uniform4.xyzw;


    let diffuseUV = applyTransform(input.UV, materialUniforms.diffuseTextureTransform);
    let normalUV = applyTransform(input.UV, materialUniforms.normalTextureTransform);
    let roughnessUV = applyTransform(input.UV, materialUniforms.roughnessTextureTransform);

    let diffuseColor = textureSample(diffuseTexture, diffuseSampler, diffuseUV);
    let normalColor = textureSample(normalTexture, normalSampler, normalUV);
    let roughnessColor = textureSample(roughnessTexture, roughnessSampler, roughnessUV);

    var diffuseValue = diffuseColor.rgb;
    var normalValue = normalColor.rgb * 2.0 - 1.0;
    var roughnessValue = roughnessColor.r;
    var metalnessValue = roughnessColor.g;

    diffuseValue *= materialUniforms.diffuseFactor;
    roughnessValue *= materialUniforms.roughnessFactor;
    metalnessValue *= materialUniforms.metalnessFactor;

    var normalW = normalize(input.normal);
    var positionW = input.worldPosition.xyz;

    var TBNUV : vec2f = input.UV;
    var TBN = cotangent_frame(normalW, positionW, TBNUV, vec2f(-1.0, 1.0));
    
    let normalStrength = 1.0; // Adjust this value to control the strength of the normal mapping
    let blendedNormal = normalValue;
    normalW = perturbNormalBase(TBN, blendedNormal, normalStrength);

    // var l = dot(normalW, fragmentUniforms.lightDirection) * 0.5 + 0.5;

    // var litDiffuse = diffuseValue * l;

    return FragmentOutput(
        vec4f(diffuseValue, roughnessValue),
        vec4f(normalW, 1.0),
        vec4f(0.0, metalnessValue, 0.0, 1.0)
    );
}
        `);

// deferredShader.addUniformRequirement("GlobalUniforms", 0, Float32Array, 16);
// deferredShader.addUniformRequirement("uniformData", 1, Float32Array, 256 * 4); // 256 vec4s

// deferredShader.addUniformRequirement("fragmentUniforms", 0, Float32Array, 3);
// deferredShader.addTextureRequirement("diffuseTexture", 1);
// deferredShader.addTextureRequirement("normalTexture", 3);
// deferredShader.addTextureRequirement("roughnessTexture", 5);
// deferredShader.addTextureRequirement("occlusionTexture", 7);
// deferredShader.addTextureRequirement("emissiveTexture", 9);

        this.pipelineSettings.fragment.targets = [
            {format: "rgba8unorm"},
            {format: "rgba16float"},
            {format: "rgba8unorm"},
        ]
    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(1)
            label: "Local Bind Group Layout",
            entries: [
                // {
                //     binding: 0, // fragmentUniforms
                //     visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
                //     buffer: { type: "uniform" }
                // },
                {
                    binding: 0, // diffuseTexture
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
                },
                {
                    binding: 1, // diffuseSampler
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: { type: "filtering" }
                },
                {
                    binding: 2, // normalTexture
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
                },
                {
                    binding: 3, // normalSampler
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: { type: "filtering" }
                },
                {
                    binding: 4, // roughnessTexture
                    visibility: GPUShaderStage.FRAGMENT,
                    texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
                },
                {
                    binding: 5, // roughnessSampler
                    visibility: GPUShaderStage.FRAGMENT,
                    sampler: { type: "filtering" }
                },
            ]
        });

        // console.log('layout', this.pipelineSettings.layout);

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Deferred Pipeline Layout",
            bindGroupLayouts: [
                WebEngine.sceneBindGroupLayout,     // @group(0)
                this.localBindGroupLayout          // @group(1)
            ]
        });


        // console.log('layout', this.pipelineSettings.layout);

    }
}

const defaultDeferredShader = new DeferredShader('defaultDeferredShader');
ShaderStore.addShader(defaultDeferredShader);
