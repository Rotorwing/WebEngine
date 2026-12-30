class WireframeShader extends Shader {
    constructor(label){
        super(label ?? "wireframeShader",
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
    // @location(1) normal: vec3f,
    // @location(2) texcoord: vec2f,
    @builtin(instance_index) offset: u32,
    @builtin(vertex_index) index: u32
};
struct VertexOutput {
    @builtin(position) position : vec4f,
    @location(1) worldPosition: vec4f,
    @location(2) bc: vec4f,
    @location(3) uniform0: vec4f,
};

fn indexToBC(index: u32) -> vec3f {
    switch index % 3 {
        case 0, default: {
            return vec3f(1,0,0);
        }
        case 1: {
            return vec3f(0,1,0);
        }
        case 2: {
            return vec3f(0,0,1);
        }
  }
}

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

    output.bc = vec4f(indexToBC(input.index), 1.0);

    output.uniform0 = uniformData[materialOffset + 0].xyzw;


    return output;
}

/* FRAGMENT */


// @group(1) @binding(0) var<uniform> fragmentUniforms: FragmentUniforms;

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {

    let color = input.uniform0.rgb;
    let bary = input.bc.xyz;
    let line_width = 1.5;
    let d = fwidth(bary);
    let a3 = smoothstep(vec3<f32>(0.0), d * line_width, bary);
    let edge_factor = min(min(a3.x, a3.y), a3.z);
    if(edge_factor>0.9){
        discard;
    }

    // Blend between line color (black) and face color (transparent or shaded)
    let line_color = vec4f(color, 1.0);
    // let face_color = vec4<f32>(0.0, 0.0, 0.0, 0.0);
    return line_color;
    // return mix(line_color, face_color, edge_factor);
}
        `);

        this.pipelineSettings.fragment.targets = [
            {format: "rgba8unorm"},
        ]
        this.pipelineSettings.primitive.cullMode = 'none';
    }

    onBuildPipeline(engine){
        const device = engine.device;

        // this.localBindGroupLayout = device.createBindGroupLayout({ // @group(1)
        //     label: "Local Bind Group Layout",
        //     entries: [
        //         BindGroupLayouts.Uniform(0),
        //     ]
        // });

        // console.log('layout', this.pipelineSettings.layout);

        this.pipelineSettings.layout = device.createPipelineLayout({
            label: "Deferred Pipeline Layout",
            bindGroupLayouts: [
                WebEngine.sceneBindGroupLayout,     // @group(0)
                // this.localBindGroupLayout          // @group(1)
            ]
        });


        // console.log('layout', this.pipelineSettings.layout);

    }
}

const defaultWireframeShader = new WireframeShader('defaultWireframeShader');
ShaderStore.addShader(defaultWireframeShader);
