const SMAAEdgeEffectShader = new EffectShader("SMAAEdgeEffectShader",
/* glsl */ `

const LUMA_THRESHOLD: f32 = 0.05;
const HUE_THRESHOLD: f32 = 0.4;
const LOCAL_CONTRAST_ADAPTATION_FACTOR: f32 = 2.0;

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
@group(0) @binding(0) var renderTexture: texture_2d<f32>;

fn luminance(color: vec3f) -> f32 {
    return dot(color, vec3f(0.2126, 0.7152, 0.0722));
}

fn getFactor(color: vec3f) -> f32 {
    let l = luminance(color);
    return saturate(l);
}

fn getPseudoHueVector(rgb: vec3f) -> vec2f {
    let x = 0.707106 * (rgb.r - rgb.b); 
    let y = 0.577350 * (2.0 * rgb.g - rgb.r - rgb.b);
    
    return normalize(vec2(x, y) + 0.00001);
}

fn getHueDiscontinuity(rgbA: vec3f, rgbB: vec3f) -> f32 {
    // 1. Get the 2D hue directions
    let hueA = getPseudoHueVector(rgbA);
    let hueB = getPseudoHueVector(rgbB);
    
    // 2. Dot product gives the cosine of the angle between them (-1.0 to 1.0)
    let hueSimilarity = dot(hueA, hueB);
    
    // 3. Convert to a 0.0 (same) to 1.0 (opposite) discontinuity metric
    return 1.0 - hueSimilarity; 
}



@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    let size = vec2f(textureDimensions(renderTexture));
    let coord = vec2i(input.uv * size);

    let cRoot = textureLoad(renderTexture, coord, 0);
    let cLeft = textureLoad(renderTexture, coord - vec2i(1, 0), 0);
    let cTop = textureLoad(renderTexture, coord - vec2i(0, 1), 0);

    let lRoot = getFactor(cRoot.rgb);
    let lLeft = getFactor(cLeft.rgb);
    let lTop = getFactor(cTop.rgb);

    var delta = vec4f(0.0);
    delta.xy = abs(vec2f(lRoot - lLeft, lRoot - lTop));

    var edges = step(vec2f(LUMA_THRESHOLD), delta.xy);

    if(dot(edges, vec2f(1.0)) == 0.0) {
        discard;
    }

    let cRight = textureLoad(renderTexture, coord + vec2i(1, 0), 0);
    let cBottom = textureLoad(renderTexture, coord + vec2i(0, 1), 0);

    let lRight = getFactor(cRight.rgb);
    let lBottom = getFactor(cBottom.rgb);

    delta.zw = abs(vec2f(lRoot - lRight, lRoot - lBottom));

    var maxDelta:vec2f = max(delta.xy, delta.zw);

    let cLeftLeft = textureLoad(renderTexture, coord - vec2i(2, 0), 0);
    let cTopTop = textureLoad(renderTexture, coord + vec2i(0, 2), 0);

    let lLeftLeft = getFactor(cLeftLeft.rgb);
    let lTopTop = getFactor(cTopTop.rgb);

    delta.zw = abs(vec2f(lLeft-lLeftLeft, lTop-lTopTop));

    maxDelta = max(maxDelta, delta.zw);
    let finalDelta:f32 = max(maxDelta.x, maxDelta.y);

    edges.xy *= step(vec2f(finalDelta), LOCAL_CONTRAST_ADAPTATION_FACTOR * delta.xy);


    // dX += step(HUE_THRESHOLD, getHueDiscontinuity(cRoot.rgb, cX.rgb));
    // dY += step(HUE_THRESHOLD, getHueDiscontinuity(cRoot.rgb, xY.rgb));

    // delta = saturate(delta);

    // return cRoot*0.25 + vec4f(dX, dY, 0.0, 0.0);
    return vec4f(edges, 0.0, 1.0);
}
`);

SMAAEdgeEffectShader.pipelineSettings.fragment.targets = [
    {format: "rgba16float"},
]
SMAAEdgeEffectShader.pipelineSettings.depthStencil = undefined;

SMAAEdgeEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "SMAA Edge Bind Group Layout",
        entries: [
            {
                binding: 0, // inputTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "SMAA Edge Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(SMAAEdgeEffectShader);