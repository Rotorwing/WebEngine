class HBAOPBlurEffectShader extends EffectShader{
    constructor(label){
        super(label ?? "HBAOPBlurEffectShader",
/* glsl */ `

struct Params {
    // dir: vec2<f32>,
    tapOffset: vec2<f32>,
    inputSize: vec2<f32>,
    outputSize: vec2<f32>
};

struct VertexInput {
    @builtin(vertex_index) vi: u32,
    @builtin(instance_index) index: u32
}

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) uv : vec2<f32>,
    @location(2) dir : vec2<f32>,
    @location(3) @interpolate(flat) index : u32,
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

    out.dir = dirs[input.index%2];
    out.index = input.index;
    return out;
}

/* FRAGMENT */

// @group(0) @binding(0) var renderSampler: sampler;
@group(0) @binding(0) var inputTexture: texture_2d<f32>;
@group(0) @binding(1) var inputSampler: sampler;
@group(0) @binding(2) var depthTexture: texture_2d<f32>;
// @group(0) @binding(2) var depthTexture: texture_depth_2d;
@group(0) @binding(3) var depthSampler: sampler;
@group(0) @binding(4) var<uniform> params : Params;

// const weights = array<f32,5>(
//     0.22702703,
//     0.19459459,
//     0.12162162,
//     0.05405405,
//     0.01621622
// );

fn sampleInput(coord: vec2f) -> f32 {
    let uv = coord / params.inputSize;
    return textureSampleLevel(inputTexture, inputSampler, uv, 0.0).r;
}
fn sampleInputRGB(coord: vec2f) -> vec4f {
    let uv = coord / params.inputSize;
    return textureSampleLevel(inputTexture, inputSampler, uv, 0.0);
}
fn gatherDepth(coord: vec2f) -> vec4f {
    let uv = coord / vec2f(textureDimensions(depthTexture));
    return textureGather(0, depthTexture, depthSampler, uv);
}

fn maxMinComp(val:vec4f) -> vec2f {
    return vec2f (
        max(max(val.x, val.y), max(val.z, val.w)),
        min(min(val.x, val.y), min(val.z, val.w)),
    );
}

fn depthFalloff(dist:f32, i: u32) -> f32 {
    let gain = mix(0.1, 1.5, step(2.5, f32(i))); //2.5 for 1/2 res
    return clamp(1.025-dist*gain, 0.0, 1.0); //*2.5
}

fn linearize(d: f32, near:f32, far:f32) -> f32 {
    // standard Z; for reversed Z use near*far / (near + d*(far-near))
    return near * far / (far - d * (far - near));
}

@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    // return vec4f(vec3(textureSample(depthTexture, depthSampler, input.uv)), 1.0);
    // return vec4f(vec3(linearize(textureSample(depthTexture, depthSampler, input.uv), 0.1, 100.)*0.1), 1.0);
    // return mix(vec4(1,1,1,1), vec4(0.1,1,1,1), input.dir.x);
    let depthSize = vec2f(textureDimensions(depthTexture));
    // let size = vec2f(textureDimensions(inputTexture));

    let readCoord = floor(input.uv * params.inputSize) + vec2f(0.5) + params.tapOffset;
    // let writeCoord = floor(input.uv * params.outputSize) + vec2f(0.5);
    let depthCoord = floor(input.uv * depthSize) + vec2f(0.0); // + vec2f(1.0); for 1/2 res

    let centerCoord = readCoord;
    let leftCoord = readCoord - (input.dir*1.5);
    let rightCoord = readCoord + (input.dir*1.5);

    let centerDepthCoord = depthCoord;
    let leftDepthCoord = depthCoord - (input.dir*2.0); // 3 for 1/2 res
    let rightDepthCoord = depthCoord + (input.dir*2.0);
    // |-----|-----|-----|-----|-----|
    // |     L     |  C  |     R     |
    // |-----|-----|-----|-----|-----|
    let centerColor = sampleInput( centerCoord );
    let leftColor = sampleInput( leftCoord );
    let rightColor = sampleInput( rightCoord );

    let centerMaxMin = maxMinComp(gatherDepth( centerDepthCoord ));
    let leftMaxMin = maxMinComp(gatherDepth( leftDepthCoord ));
    let rightMaxMin = maxMinComp(gatherDepth( rightDepthCoord ));

    let leftDist = max(abs(centerMaxMin.x-leftMaxMin.y), abs(centerMaxMin.y-leftMaxMin.x));
    let rightDist = max(abs(centerMaxMin.x-rightMaxMin.y), abs(centerMaxMin.y-rightMaxMin.x));
    
    let leftFalloff = depthFalloff(leftDist, input.index);
    let rightFalloff = depthFalloff(leftDist, input.index);
    let leftGain = leftFalloff * 2.0;
    let rightGain = rightFalloff * 2.0;
    // let leftGain = leftFalloff + (2-rightFalloff);
    // let rightGain = rightFalloff + (2-leftFalloff);
    let centerGain = 1.0;//+(2.0-leftGain)+(2.0-rightGain);

    var avg = (leftColor * leftGain + centerColor * centerGain + rightColor * rightGain)/(leftGain+centerGain+rightGain);
    //  |0.5*leftGain|0.5*leftGain|centerGain|0.5*rightGain|0.5*rightGain|
    // avg = mix(avg, 
    //     avg*clamp(
    //         min(
    //             min(avg, centerColor/(centerGain/5)),
    //             min(leftColor/(leftFalloff+0.05), rightColor/(rightFalloff+0.05))
    //         ), 0.0, 1.0),
    //     0.2);

    // let newUV = (vec2f(coord)+vec2f(0.5))/size;
    // let color = textureSampleLevel(inputTexture, inputSampler, newUV, 0.0).r;

    // let texel = input.dir / size;
    // var result = 0.0;//textureSampleLevel(inputTexture, inputSampler, input.uv, 0.0).r * weights[0];

    // // for (var i = 1; i < 5; i++) {
    // //     let offset = texel * 2.0 * (f32(i)+0.5);
    // //     result += textureSampleLevel(inputTexture, inputSampler, input.uv+offset, 0.0).r * weights[i];
    // //     result += textureSampleLevel(inputTexture, inputSampler, input.uv-offset, 0.0).r * weights[i];
    // // }
    // result += textureSampleLevel(inputTexture, inputSampler, input.uv, 0.0).r;
    // result += textureSampleLevel(inputTexture, inputSampler, input.uv+texel*1.5, 0.0).r;
    // result += textureSampleLevel(inputTexture, inputSampler, input.uv-texel*1.5, 0.0).r;
    // let test = sampleInputRGB(readCoord);
    // return vec4f(vec3(linearize(centerMaxMin.r, 0.1, 100.)*0.1), 1.0);
    // return vec4f(vec3(rightGain*0.5), 1.0);
    return vec4f(vec3f(avg), 1.0);
}
        `);

        this.pipelineSettings.fragment.targets = [
            {format: "r16float"},
        ]
        this.pipelineSettings.depthStencil = undefined;
    }

    onBuildPipeline(engine){
        const device = engine.device;

        this.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
            label: "HBAO+ Blur Bind Group Layout",
            entries: [
                BindGroupLayouts.Texture2D(0),
                BindGroupLayouts.Sampler(1),
                // BindGroupLayouts.TextureDepth2D(2),
                // BindGroupLayouts.DepthSampler(3),
                BindGroupLayouts.Texture2D(2),
                BindGroupLayouts.Sampler(3),
                BindGroupLayouts.Uniform(4)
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

const defaultHBAOPBlurEffectShader = new HBAOPBlurEffectShader('defaultHBAOPBlurEffectShader');
ShaderStore.addShader(defaultHBAOPBlurEffectShader);