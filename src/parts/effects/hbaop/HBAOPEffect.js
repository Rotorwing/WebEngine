class HBAOPEffect {
    constructor(name, engine) {
        this.name = name;
        this._engine = engine;

        this.downsampleSize;

        this.depthTextureArray;
        this.aoTextureArray;
        this.interleavedTexture;
        this.blurredTexture;
        
        // this.depthEffect = new HBAOPDepthEffect(`${name}_edge`, engine);
        this.deinterleaveEffect = new HBAOPDeinterleaveEffect(`${name}_deinterleave`, engine);
        this.AOEffect = new HBAOPAOEffect(`${name}_AO`, engine);
        this.interleaveEffect = new HBAOPInterleaveEffect(`${name}_interleave`, engine);
        this.blurEffect = new HBAOPBlurEffect(`${name}_blur`, engine);
        this.blendEffect = new HBAOPBlendEffect(`${name}_blend`, engine);

        this.inputColorTexture;
        this.depthTexture;
        this.normalTexture;
        this.destinationTexture;

    }

    setup(inputColorTexture, depthTexture, deferredNormal, destinationTexture){
        this.inputColorTexture = inputColorTexture
        this.depthTexture = depthTexture;
        this.normalTexture = deferredNormal;
        this.destinationTexture = destinationTexture;

        this.downsampleSize = {
            width: Math.ceil(depthTexture.width/4),
            height: Math.ceil(depthTexture.height/4),
            layers: 16
        }

        this.depthTextureArray =  new StorageTextureArray(`${this.name}_deinter_tex`, this.downsampleSize, 'r32float', this._engine);
        this.depthTextureArray.build();
        
        this.aoTextureArray =  new StorageTextureArray(`${this.name}_ao_tex`, this.downsampleSize, 'r32float', this._engine);
        this.aoTextureArray.build();
        
        this.interleavedTexture = new RenderTexture(`${this.name}_inter`,{width: depthTexture.width, height: depthTexture.height}, 'r16float', this._engine);
        this.interleavedTexture.build();

        this.blurredTexture = new RenderTexture(`${this.name}_blur`,{width: depthTexture.width, height: depthTexture.height}, 'r16float', this._engine);
        this.blurredTexture.build();

        // this._engine.device.pushErrorScope('validation');
        this.deinterleaveEffect.setup(depthTexture, this.depthTextureArray);
        this.AOEffect.setup(this.depthTextureArray, deferredNormal, this.aoTextureArray);

        this.interleaveEffect.setup(this.aoTextureArray, this.interleavedTexture);
        this.blurEffect.setup(this.interleavedTexture, this.blurredTexture);
        this.blendEffect.setup(inputColorTexture, this.blurredTexture, destinationTexture);
        // this._engine.device.popErrorScope().then((err) => err && console.error(err.message));

    }

    render(commandEncoder, engine){
        // this._engine.device.pushErrorScope('validation');
        this.deinterleaveEffect.compute(commandEncoder, engine);
        this.AOEffect.compute(commandEncoder, engine);
        this.interleaveEffect.render(commandEncoder, engine);
        this.blurEffect.render(commandEncoder, engine);
        this.blendEffect.render(commandEncoder, engine);

        // this._engine.device.popErrorScope().then((err) => err && console.error(err.message));
    }

    onResize(engine){
        this.downsampleSize = {
            width: Math.ceil(this.depthTexture.width/4),
            height: Math.ceil(this.depthTexture.height/4),
            layers: 16
        }

        this.depthTextureArray.resize(this.downsampleSize);
        this.aoTextureArray.resize(this.downsampleSize);
        this.interleavedTexture.resize({width: this.depthTexture.width, height: this.depthTexture.height});
        this.blurredTexture.resize({width: this.depthTexture.width, height: this.depthTexture.height});

        this.deinterleaveEffect.onResize(engine);
        this.AOEffect.onResize(engine);
        this.interleaveEffect.onResize(engine);
        this.blurEffect.onResize(engine);
        this.blendEffect.onResize(engine);
    }

}