const SMAACalculationEffectShader = new EffectShader("SMAACalculationEffectShader",
/* glsl */ `

const MAX_SEARCH_STEPS: u32 = 16;
const MAX_SEARCH_STEPS_DIAG: u32 = 8;
const CORNER_ROUNDING: u32 = 25;
const LOCAL_CONTRAST_ADAPTATION_FACTOR: f32 = 2.0;

const AREATEX_MAX_DISTANCE: f32 = 16.0;
const AREATEX_MAX_DISTANCE_DIAG: f32 = 20.0;
const AREATEX_PIXEL_SIZE: vec2f = vec2f(1.0 / 160.0, 1.0 / 560.0);
const AREATEX_SUBTEX_SIZE: f32 = (1.0 / 7.0);
const SEARCHTEX_SIZE: vec2f = vec2f(66.0, 33.0); 
const SEARCHTEX_PACKED_SIZE: vec2f = vec2f(64.0, 16.0); 
const CORNER_ROUNDING_NORM: f32 = f32(CORNER_ROUNDING) / 100.0;


const SIZE = vec2f(530.0, 482.0);
// const screen: vec4f = vec4f(vec2f(1.0)/SIZE, SIZE);
struct Screen {
    inv_size: vec2f,
    size: vec2f,
};
@group(0) @binding(0) var<uniform> screen: Screen;

// THIS REALLY NEEDS TO BE A UNIFORM
// const screen: vec4f = vec4f(1.0/1280.0, 1.0/720.0, 1.0/1280.0, 1.0/720.0); // x=1/width, y=1/height, z=width, w=height

struct VertexOutput {
    @builtin(position) position : vec4<f32>,
    @location(1) texcoord : vec2<f32>,
    @location(2) pixcoord : vec2<f32>,
    @location(3) offset0: vec4f,
    @location(4) offset1: vec4f,
    @location(5) offset2: vec4f,
};


// fn edgeDetectionVS(texcoord: vec2f) -> array<vec4f, 3> {
//     var offset: array<vec4f, 3>;
//     offset[0] = fma(screen.inv_size.xyxy, vec4f(-1.0, 0.0, 0.0, -1.0), texcoord.xyxy); // texcoord + [(-1, 0), (0, -1)]
//     offset[1] = fma(screen.inv_size.xyxy, vec4f( 1.0, 0.0, 0.0,  1.0), texcoord.xyxy); // texcoord + [(1, 0), (0, 1)]
//     offset[2] = fma(screen.inv_size.xyxy, vec4f(-2.0, 0.0, 0.0, -2.0), texcoord.xyxy); // texcoord +  [(-2, 0), (0, -2)]
//     return offset;
// }

@vertex
fn vs_main(@builtin(vertex_index) vi: u32) -> VertexOutput {
    // vi = 0,1,2  ->  uv = (0,0), (2,0), (0,2)
    let uv = vec2f(f32((vi << 1u) & 2u), f32(vi & 2u));

    var out: VertexOutput;
    out.position = vec4f(uv * 2.0 - 1.0, 0.0, 1.0);
    out.texcoord = vec2f(uv.x, 1.0 - uv.y); // flip Y so uv (0,0) is top-left, matching texture space
    out.pixcoord = out.texcoord * screen.size; // pixel coordinates in the render target
    // var offset = edgeDetectionVS(out.uv);
    out.offset0 = screen.inv_size.xyxy * vec4(-0.25, -0.125,  1.25, -0.125) + out.texcoord.xyxy;
    out.offset1 = screen.inv_size.xyxy * vec4(-0.125, -0.25, -0.125,  1.25) + out.texcoord.xyxy;
    out.offset2 = screen.inv_size.xyxy * vec4(-2.0, 2.0, -2.0, 2.0) * f32(MAX_SEARCH_STEPS) + vec4f(out.texcoord.xy, out.texcoord.xy);
    return out;
}

/* FRAGMENT */

@group(0) @binding(1) var edgesTexture: texture_2d<f32>;
@group(0) @binding(2) var edgesSampler: sampler;

@group(0) @binding(3) var areaTexture: texture_2d<f32>;
@group(0) @binding(4) var areaSampler: sampler;

@group(0) @binding(5) var searchTexture: texture_2d<f32>;
@group(0) @binding(6) var searchSampler: sampler;


// fn SMAAGatherNeighbors(texcoord: vec2f, txture: texture_2d<f32>, s: sampler) -> vec3f {
//     return textureGather(0, texture, s, texcoord - vec2f(-0.5, -0.5) * screen.inv_size).grb;
// }

// fn SMAACalculatePredicatedThreshold(texcoord: vec2f, txture: texture_2d<f32>, s: sampler) -> f32 {
//     let neighbors = SMAAGatherNeighbors(texcoord, txture, s);
//     let delta = abs(neighbors.xx - neighbors.yz);
//     let edges = step(vec2f(PREDICATION_THRESHOLD), delta);
//     return PREDICATION_SCALE * THRESHOLD * (1.0 - PREDICATION_STRENGTH * edges);
// }

fn movc2(cond: vec2<bool>, dest: ptr<function, vec2f>, src: vec2f) {
    if (cond.x) {
        (*dest).x = src.x;
    }
    if (cond.y) {
        (*dest).y = src.y;
    }
}
fn movc4(cond: vec4<bool>, dest: ptr<function, vec4f>, src: vec4f) {
    if (cond.x) {
        (*dest).x = src.x;
    }
    if (cond.y) {
        (*dest).y = src.y;
    }
    if (cond.z) {
        (*dest).z = src.z;
    }
    if (cond.w) {
        (*dest).w = src.w;
    }
}

/**
 * Allows to decode two binary values from a bilinear-filtered access.
 */
fn decodeDiagBilinearAccess2(e: vec2f) -> vec2f {
    // Bilinear access for fetching 'e' have a 0.25 offset, and we are
    // interested in the R and G edges:
    //
    // +---G---+-------+
    // |   x o R   x   |
    // +-------+-------+
    //
    // Then, if one of these edge is enabled:
    //   Red:   (0.75 * X + 0.25 * 1) => 0.25 or 1.0
    //   Green: (0.75 * 1 + 0.25 * X) => 0.75 or 1.0
    //
    // This function will unpack the values (mad + mul + round):
    // wolframalpha.com: round(x * abs(5 * x - 5 * 0.75)) plot 0 to 1
    var _e = e;
    _e.r = _e.r * abs(5.0 * _e.r - 5.0 * 0.75);
    return round(_e);
}

fn decodeDiagBilinearAccess4(e: vec4f) -> vec4f {
    var _e = e;
    _e.rb = _e.rb * abs(5.0 * _e.rb - 5.0 * 0.75);
    return round(_e);
}

/**
 * These functions allows to perform diagonal pattern searches.
 */
struct SearchResult {
    e: vec2f,
    coord: vec2f,
}
fn searchDiag1(edgesTex: texture_2d<f32>, edgesSamp: sampler, texcoord: vec2f, dir: vec2f) -> SearchResult {
    var coord = vec4f(texcoord, -1.0, 1.0);
    var t = vec3f(screen.inv_size, 1.0);
    var e = vec2f(0.0);
    while (coord.z < f32(MAX_SEARCH_STEPS_DIAG - 1u) && coord.w > 0.9) {
        coord.xyz = fma(t, vec3f(dir, 1.0), coord.xyz);
        e = textureSampleLevel(edgesTex, edgesSamp, coord.xy, 0.0).rg;
        coord.w = dot(e, vec2f(0.5));
    }
    var result: SearchResult;
    result.e = e;
    result.coord = coord.xy;
    return result;
}

fn searchDiag2(edgesTex: texture_2d<f32>, edgesSamp: sampler, texcoord: vec2f, dir: vec2f) -> SearchResult {
    var coord = vec4f(texcoord, -1.0, 1.0);
    coord.x += 0.25 * screen.inv_size.x;
    var t = vec3f(screen.inv_size, 1.0);
    var e = vec2f(0.0);
    while (coord.z < f32(MAX_SEARCH_STEPS_DIAG - 1u) && coord.w > 0.9) {
        coord.xyz = fma(t, vec3f(dir, 1.0), coord.xyz);

        // Fetch both edges at once using bilinear filtering:
        e = textureSampleLevel(edgesTex, edgesSamp, coord.xy, 0.0).rg;
        e = decodeDiagBilinearAccess2(e);

        // Non-optimized version:
        // e.g = textureSampleLevel(edgesTex, edgesSamp, coord.xy).g;
        // e.r = textureSampleLevel(edgesTex, edgesSamp, coord.xy, int2(1, 0)).r;

        coord.w = dot(e, vec2f(0.5));
    }
    var result: SearchResult;
    result.e = e;
    result.coord = coord.xy;
    return result;
}

/** 
 * Similar to SMAAArea, this calculates the area corresponding to a certain
 * diagonal distance and crossing edges 'e'.
 */
fn areaDiag(areaTex: texture_2d<f32>, areaSamp: sampler, dist: vec2f, e: vec2f, offset: f32) -> vec2f {
    var texcoord: vec2f = AREATEX_MAX_DISTANCE_DIAG * e + dist;

    // We do a scale and bias for mapping to texel space:
    texcoord = fma(AREATEX_PIXEL_SIZE, texcoord, 0.5 * AREATEX_PIXEL_SIZE);

    // Diagonal areas are on the second half of the texture:
    texcoord.x += 0.5;

    // Move to proper place, according to the subpixel offset:
    texcoord.y += AREATEX_SUBTEX_SIZE * offset;

    // Do it!
    return textureSampleLevel(areaTex, areaSamp, texcoord, 0.0).rg;
}

/**
 * This searches for diagonal patterns and returns the corresponding weights.
 */
fn calculateDiagWeights(edgesTex: texture_2d<f32>, edgesSamp: sampler, areaTex: texture_2d<f32>, areaSamp: sampler, texcoord: vec2f, e: vec2f, subsampleIndices: vec4f) -> vec2f{
    var weights: vec2f = vec2f(0.0);

    // Search for the line ends:
    var d: vec4f;
    var end: vec2f;
    var sr: SearchResult;
    var c: vec4f;

    if ( e.r > 0.0){
        sr = searchDiag1(edgesTex, edgesSamp, texcoord, vec2f(-1.0, 1.0));
        d.xz = sr.coord; end = sr.e;
        d.x += f32(end.y > 0.9);
    } else{
        d.xz = vec2f(0.0);
    }
    sr = searchDiag1(edgesTex, edgesSamp, texcoord, vec2f(1.0, -1.0));
    d.yw = sr.coord; end = sr.e;

    if (d.x + d.y > 2.0) { // d.x + d.y + 1 > 3
        // Fetch the crossing edges:
        var coords: vec4f = fma(vec4f(-d.x + 0.25, d.x, d.y, -d.y -0.25), screen.inv_size.xyxy, texcoord.xyxy);
        c.xy = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(-1, 0)).rg;
        c.zw = textureSampleLevel(edgesTex, edgesSamp, coords.zw, 0.0, vec2i(1, 0)).rg;
        c.yxwz = decodeDiagBilinearAccess4(c.xyzw);

        // Non-optimized version:
        // var coords: vec4f = fma(vec4f(-d.x, d.x, d.y, -d.y), screen.inv_size.xyxy, texcoord.xyxy);
        // var c: vec4f;
        // c.x = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(-1, 0)).g;
        // c.y = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(0, 0)).r;
        // c.z = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(1, 0)).g;
        // c.w = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(1, -1)).r;

        // Merge crossing edges at each side into a single value:
        var cc: vec2f = fma(vec2f(2.0), c.xz, c.yw);

        // Remove the crossing edge if we didn't found the end of the line:
        movc2(vec2<bool>(step(vec2f(0.9), d.zw)), &cc, vec2f(0.0));

        // Fetch the areas for this line:
        weights += areaDiag(areaTex, areaSamp, d.xy, cc, subsampleIndices.z);
    }

    // Search for the line ends:
    sr = searchDiag2(edgesTex, edgesSamp, texcoord, vec2f(-1.0, -1.0));
    d.xz = sr.coord; end = sr.e;
    if(textureSampleLevel(edgesTex, edgesSamp, texcoord, 0.0, vec2i(1, 0)).r > 0.0) {
        sr = searchDiag2(edgesTex, edgesSamp, texcoord, vec2f(1.0, 1.0));
        d.yw = sr.coord; end = sr.e;
        d.y += f32(end.y > 0.9);
    } else {
        d.yw = vec2f(0.0);
    }

    if (d.x + d.y > 2.0) { // d.x + d.y + 1 > 3
        // Fetch the crossing edges:
        var coords: vec4f = fma(vec4f(-d.x, -d.x, d.y, d.y), screen.inv_size.xyxy, texcoord.xyxy);
        c.x = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(-1, 0)).g;
        c.y = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0, vec2i(0, 0)).r;
        c.zw = textureSampleLevel(edgesTex, edgesSamp, coords.zw, 0.0, vec2i(1, 0)).gr;

        var cc: vec2f = fma(vec2f(2.0), c.xz, c.yw);

        // Remove the crossing edge if we didn't found the end of the line:
        movc2(vec2<bool>(step(vec2f(0.9), d.zw)), &cc, vec2f(0.0));

        // Fetch the areas for this line:
        weights += areaDiag(areaTex, areaSamp, d.xy, cc, subsampleIndices.w).gr;
    }

    return weights;
}

//-----------------------------------------------------------------------------
// Horizontal/Vertical Search Functions

/**
 * This allows to determine how much length should we add in the last step
 * of the searches. It takes the bilinearly interpolated edge (see 
 * @PSEUDO_GATHER4), and adds 0, 1 or 2, depending on which edges and
 * crossing edges are active.
 */
fn searchLength(searchTex: texture_2d<f32>, searchSamp: sampler, e: vec2f, offset: f32) -> f32 {
    // The texture is flipped vertically, with left and right cases taking half
    // of the space horizontally:

    var scale = SEARCHTEX_SIZE * vec2f(0.5, -1.0);
    var bias = SEARCHTEX_SIZE * vec2f(offset, 1.0);

    // Scale and bias to access texel centers:
    scale += vec2f(-1.0,  1.0);
    bias  += vec2f( 0.5, -0.5);

    // Convert from pixel coordinates to texcoords:
    // (We use SEARCHTEX_PACKED_SIZE because the texture is cropped)
    scale *= vec2f(1.0) / SEARCHTEX_PACKED_SIZE;
    bias  *= vec2f(1.0) / SEARCHTEX_PACKED_SIZE;

    // Lookup the search texture:
    return textureSampleLevel(searchTex, searchSamp, fma(scale, e, bias), 0.0).r;
}

/**
 * Horizontal/vertical search functions for the 2nd pass.
 */
fn searchXLeft(edgesTex: texture_2d<f32>, edgesSamp: sampler, searchTex: texture_2d<f32>, searchSamp: sampler, texcoord: vec2f, end: f32) -> f32 {
    /**
     * @PSEUDO_GATHER4
     * This texcoord has been offset by (-0.25, -0.125) in the vertex shader to
     * sample between edge, thus fetching four edges in a row.
     * Sampling with different offsets in each direction allows to disambiguate
     * which edges are active from the four fetched ones.
     */
    var e = vec2f(0.0, 1.0);
    var _texcoord = texcoord;
    while (_texcoord.x > end && 
           e.g > 0.8281 && // Is there some edge not activated?
           e.r == 0.0) { // Or is there a crossing edge that breaks the line?
        e = textureSampleLevel(edgesTex, edgesSamp, _texcoord, 0.0).rg;
        _texcoord += -vec2f(2.0, 0.0) * screen.inv_size;
    }

    var offset = fma(-(255.0 / 127.0), searchLength(searchTex, searchSamp, e, 0.0), 3.25);
    return fma(screen.inv_size.x, offset, _texcoord.x);

    // Non-optimized version:
    // We correct the previous (-0.25, -0.125) offset we applied:
    // texcoord.x += 0.25 * screen.inv_size.x;

    // The searches are bias by 1, so adjust the coords accordingly:
    // texcoord.x += screen.inv_size.x;

    // Disambiguate the length added by the last step:
    // texcoord.x += 2.0 * screen.inv_size.x; // Undo last step
    // texcoord.x -= screen.inv_size.x * (255.0 / 127.0) * searchLength(searchTex, searchSamp, e, 0.0);
    // return fma(screen.inv_size.x, offset, texcoord.x);
}

fn searchXRight(edgesTex: texture_2d<f32>, edgesSamp: sampler, searchTex: texture_2d<f32>, searchSamp: sampler, texcoord: vec2f, end: f32) -> f32 {
    var e = vec2f(0.0, 1.0);
    var _texcoord = texcoord;
    while (_texcoord.x < end &&
           e.g > 0.8281 && // Is there some edge not activated?
           e.r == 0.0) { // Or is there a crossing edge that breaks the line?
        e = textureSampleLevel(edgesTex, edgesSamp, _texcoord, 0.0).rg;
        _texcoord += vec2f(2.0, 0.0) * screen.inv_size;
    }

    var offset = fma(-(255.0 / 127.0), searchLength(searchTex, searchSamp, e, 0.5), 3.25);
    return fma(-screen.inv_size.x, offset, _texcoord.x);
}

fn searchYUp(edgesTex: texture_2d<f32>, edgesSamp: sampler, searchTex: texture_2d<f32>, searchSamp: sampler, texcoord: vec2f, end: f32) -> f32 {
    var e = vec2f(1.0, 0.0);
    var _texcoord = texcoord;
    while (_texcoord.y > end &&
           e.r > 0.8281 && // Is there some edge not activated?
           e.g == 0.0) { // Or is there a crossing edge that breaks the line?
        e = textureSampleLevel(edgesTex, edgesSamp, _texcoord, 0.0).rg;
        _texcoord += -vec2f(0.0, 2.0) * screen.inv_size;
    }

    var offset = fma(-(255.0 / 127.0), searchLength(searchTex, searchSamp, e.gr, 0.0), 3.25);
    return fma(screen.inv_size.y, offset, _texcoord.y);
}

fn searchYDown(edgesTex: texture_2d<f32>, edgesSamp: sampler, searchTex: texture_2d<f32>, searchSamp: sampler, texcoord: vec2f, end: f32) -> f32 {
    var e = vec2f(1.0, 0.0);
    var _texcoord = texcoord;
    while (_texcoord.y < end &&
           e.r > 0.8281 && // Is there some edge not activated?
           e.g == 0.0) { // Or is there a crossing edge that breaks the line?
        e = textureSampleLevel(edgesTex, edgesSamp, _texcoord, 0.0).rg;
        _texcoord += vec2f(0.0, 2.0) * screen.inv_size;
    }

    var offset = fma(-(255.0 / 127.0), searchLength(searchTex, searchSamp, e.gr, 0.5), 3.25);
    return fma(-screen.inv_size.y, offset, _texcoord.y);
}

/** 
 * Ok, we have the distance and both crossing edges. So, what are the areas
 * at each side of current edge?
 */
fn area(areaTex: texture_2d<f32>, areaSamp: sampler, dist: vec2f, e1: f32, e2: f32, offset: f32) -> vec2f {
    // Rounding prevents precision errors of bilinear filtering:
    var texcoord: vec2f = fma(vec2f(AREATEX_MAX_DISTANCE), round(4.0 * vec2f(e1, e2)), dist);

    // We do a scale and bias for mapping to texel space:
    texcoord = fma(AREATEX_PIXEL_SIZE, texcoord, 0.5 * AREATEX_PIXEL_SIZE);

    // Move to proper place, according to the subpixel offset:
    texcoord.y = fma(AREATEX_SUBTEX_SIZE, offset, texcoord.y);

    // Do it!
    return textureSampleLevel(areaTex, areaSamp, texcoord, 0.0).rg;
}

//-----------------------------------------------------------------------------
// Corner Detection Functions
fn detectHorizontalCornerPattern(edgesTex: texture_2d<f32>, edgesSamp: sampler, weights: vec2f, texcoord: vec4f, d: vec2f) -> vec2f {

    var leftRight: vec2f = step(d.xy, d.yx);
    var rounding: vec2f = (1.0 - CORNER_ROUNDING_NORM) * leftRight;

    rounding /= leftRight.x + leftRight.y; // Reduce blending for pixels in the center of a line.

    var factor: vec2f = vec2f(1.0);
    factor.x -= rounding.x * textureSampleLevel(edgesTex, edgesSamp, texcoord.xy, 0.0, vec2i(0, 1)).r;
    factor.x -= rounding.y * textureSampleLevel(edgesTex, edgesSamp, texcoord.zw, 0.0, vec2i(1, 1)).r;
    factor.y -= rounding.x * textureSampleLevel(edgesTex, edgesSamp, texcoord.xy, 0.0, vec2i(0, -2)).r;
    factor.y -= rounding.y * textureSampleLevel(edgesTex, edgesSamp, texcoord.zw, 0.0, vec2i(1, -2)).r;

    var _weights = weights * saturate(factor);

    return _weights;
}

fn detectVerticalCornerPattern(edgesTex: texture_2d<f32>, edgesSamp: sampler, weights: vec2f, texcoord: vec4f, d: vec2f) -> vec2f {

    var leftRight: vec2f = step(d.xy, d.yx);
    var rounding: vec2f = (1.0 - CORNER_ROUNDING_NORM) * leftRight;

    rounding /= leftRight.x + leftRight.y;

    var factor: vec2f = vec2f(1.0);
    factor.x -= rounding.x * textureSampleLevel(edgesTex, edgesSamp, texcoord.xy, 0.0, vec2i(1, 0)).g;
    factor.x -= rounding.y * textureSampleLevel(edgesTex, edgesSamp, texcoord.zw, 0.0, vec2i(1, 1)).g;
    factor.y -= rounding.x * textureSampleLevel(edgesTex, edgesSamp, texcoord.xy, 0.0, vec2i(-2, 0)).g;
    factor.y -= rounding.y * textureSampleLevel(edgesTex, edgesSamp, texcoord.zw, 0.0, vec2i(-2, 1)).g;

    var _weights = weights * saturate(factor);

    return _weights;
}

//-----------------------------------------------------------------------------
// Blending Weight Calculation Pixel Shader (Second Pass)

fn blendingWeightCalculationPS(
    edgesTex: texture_2d<f32>, edgesSamp: sampler,
    areaTex: texture_2d<f32>, areaSamp: sampler,
    searchTex: texture_2d<f32>, searchSamp: sampler,
    texcoord: vec2f,
    pixcoord: vec2f,
    offset: array<vec4f, 3>,
    subsampleIndices: vec4f) -> vec4f { // Just pass zero for SMAA 1x, see @SUBSAMPLE_INDICES.

    var weights: vec4f = vec4f(0.0);
    var coords: vec3f;
    var d: vec2f;

    var e = textureSampleLevel(edgesTex, edgesSamp, texcoord, 0.0).rg;

    if(e.g > 0.0) { // Edge at north

        
        // Diagonals have both north and west edges, so searching for them in
        // one of the boundaries is enough.
        weights.rg = calculateDiagWeights(edgesTex, edgesSamp, areaTex, areaSamp, texcoord, e, subsampleIndices);

        if (weights.r == -weights.g) { // weights.r + weights.g == 0.0


            // Find the distance to the left:                                 (-0.25, -0.125) -2*steps
            coords.x = searchXLeft(edgesTex, edgesSamp, searchTex, searchSamp, offset[0].xy, offset[2].x);
            coords.y = offset[1].y; // offset[1].y = texcoord.y - 0.25 * screen.inv_size.y (@CROSSING_OFFSET)
            d.x = coords.x;

            // Now fetch the left crossing edges, two at a time using bilinear
            // filtering. Sampling at -0.25 (see @CROSSING_OFFSET) enables to
            // discern what value each edge has:
            var e1 = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0).r;

            // Find the distance to the right:                                  (1.25, -0.125) +2*steps
            coords.z = searchXRight(edgesTex, edgesSamp, searchTex, searchSamp, offset[0].zw, offset[2].y);
            d.y = coords.z;


            // return vec4f(d.x, d.y, 0.0, 1.0); // debug

            // We want the distances to be in pixel units (doing this here allow to
            // better interleave arithmetic and memory accesses):
            d = abs(round(fma(screen.size.xx, d, -pixcoord.xx)));

            // SMAAArea below needs a sqrt, as the areas texture is compressed
            // quadratically:
            var sqrt_d = sqrt(d);

            // Fetch the right crossing edges:
            var e2 = textureSampleLevel(edgesTex, edgesSamp, coords.zy, 0.0, vec2i(1, 0)).r;

            // return vec4f(e1, e2, 0.0, 1.0); // debug

            // Ok, we know how this pattern looks like, now it is time for getting
            // the actual area:
            weights.rg = area(areaTex, areaSamp, sqrt_d, e1, e2, subsampleIndices.y);

            // Fix corners:
            coords.y = texcoord.y;
            weights.rg = detectHorizontalCornerPattern(edgesTex, edgesSamp, weights.rg, coords.xyzy, d);
        
        
        }else{
            e.r = 0.0; // Skip vertical processing.
        }
    }
    
    // return vec4f(d.x*0.1, d.y*0.1, 0.0, 1.0); // debug
    
    if(e.r > 0.0) { // Edge at west
        
        // Find the distance to the top:
        coords.y = searchYUp(edgesTex, edgesSamp, searchTex, searchSamp, offset[1].xy, offset[2].z);
        coords.x = offset[0].x; // offset[1].x = texcoord.x - 0.25 * screen.inv_size.x;
        d.x = coords.y;

        // Fetch the top crossing edges:
        var e1 = textureSampleLevel(edgesTex, edgesSamp, coords.xy, 0.0).g;

        // Find the distance to the bottom:
        coords.z = searchYDown(edgesTex, edgesSamp, searchTex, searchSamp, offset[1].zw, offset[2].w);
        d.y = coords.z;

        // We want the distances to be in pixel units:
        d = abs(round(fma(screen.size.yy, d, -pixcoord.yy)));

        // SMAAArea below needs a sqrt, as the areas texture is compressed 
        // quadratically:
        var sqrt_d = sqrt(d);

        // Fetch the bottom crossing edges:
        var e2 = textureSampleLevel(edgesTex, edgesSamp, coords.xz, 0.0, vec2i(0, 1)).g;

        weights.ba = area(areaTex, areaSamp, sqrt_d, e1, e2, subsampleIndices.x);

        // Fix corners:
        coords.x = texcoord.x;
        weights.ba = detectVerticalCornerPattern(edgesTex, edgesSamp, weights.ba, coords.xyxz, d);
    }

    // return vec4f(coords, 1.0);
    return weights;
}   


@fragment
fn fs_main(input: VertexOutput) -> @location(0) vec4f {
    // let size = vec2f(textureDimensions(renderTexture));
    // let coord = vec2i(input.uv * size);

    // let test = textureSampleLevel(edgesTexture, edgesSampler, input.uv, 0.0);


    // let source = textureLoad(renderTexture, coord, 0);
    // let edges = textureLoad(edgesTexture, coord, 0);

    var texcoord = input.texcoord;
    var pixcoord = input.pixcoord;
    var offset: array<vec4f, 3>;
    offset[0] = input.offset0;
    offset[1] = input.offset1;
    offset[2] = input.offset2;

    var subsampleIndices = vec4f(0.0); // For SMAA 1x, see @SUBSAMPLE_INDICES.

    // Calculate the offsets for the searches

    // Calculate weights from the edges texture and the area texture
    let weights = blendingWeightCalculationPS(
        edgesTexture, edgesSampler,
        areaTexture, areaSampler,
        searchTexture, searchSampler,
        texcoord, pixcoord, offset, subsampleIndices);

    // let weights = vec4f(0.0, 0.0, 0.0, 1.0); // For testing, just return zero weights

   
    // return vec4f(weights.r, weights.g, weights.b, 1.0);
    return weights;
    // return weights * vec4f(1.0, 0.0, 1.0, 1.0);

    // return source * 0.2 + vec4f(edges.rgb, 0.0); // For testing, just add the edges to the source color
    // return test;
}
`);

SMAACalculationEffectShader.pipelineSettings.fragment.targets = [
    {format: "rgba16float"},
]
SMAACalculationEffectShader.pipelineSettings.depthStencil = undefined;

SMAACalculationEffectShader.onBuildPipeline = (shader, engine)=>{
    const device = engine.device;

    shader.localBindGroupLayout = device.createBindGroupLayout({ // @group(0)
        label: "SMAA Calculation Bind Group Layout",
        entries: [
            {
                binding: 0, // uniforms
                visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.VERTEX,
                buffer: { type: "uniform" }
            },
            {
                binding: 1, // edgesTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
            {
                binding: 2, // edgesSampler
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
            },
            {
                binding: 3, // areaTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
            {
                binding: 4, // areaSampler
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
            },
            {
                binding: 5, // searchTexture
                visibility: GPUShaderStage.FRAGMENT,
                texture: { sampleType: "float", viewDimension: "2d", multisampled: false }
            },
            {
                binding: 6, // searchSampler
                visibility: GPUShaderStage.FRAGMENT,
                sampler: { type: "filtering" }
            },
        ]
    });

    shader.pipelineSettings.layout = device.createPipelineLayout({
        label: "SMAA Calculation Pipeline Layout",
        bindGroupLayouts: [
            shader.localBindGroupLayout          // @group(0)
        ]
    });


}

ShaderStore.addShader(SMAACalculationEffectShader);
