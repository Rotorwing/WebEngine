class HBAOPEffect {
    constructor(name, engine) {
        this.name = name;
        this._engine = engine;

        this.downsampleSize;
        this.blurCount = 2;


        this.linearDepthTexture;
        this.depthTextureArray;
        this.aoTextureArray;
        this.interleavedAOTexture;
        this.blurredTexturePing;
        this.blurredTexturePong;
        
        this.depthEffect = new HBAOPDepthEffect(`${name}_depth`, engine);
        this.deinterleaveEffect = new HBAOPDeinterleaveEffect(`${name}_deinterleave`, engine);
        this.AOEffect = new HBAOPAOEffect(`${name}_AO`, engine);
        this.interleaveEffect = new HBAOPInterleaveEffect(`${name}_interleave`, engine);
        this.blurEffect = new HBAOPBlurEffect(`${name}_blur`, engine);
        this.blendEffect = new HBAOPBlendEffect(`${name}_blend`, engine);

        this.inputColorTexture;
        this.depthTexture;
        this.normalTexture;
        this.destinationTexture;

        this.halfResBlur = false;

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

        this.linearDepthTexture = new RenderTexture(`${this.name}_depth`,{width: depthTexture.width, height: depthTexture.height}, 'r16float', this._engine);
        this.linearDepthTexture.build();

        this.depthTextureArray = new StorageTextureArray(`${this.name}_deinter_tex`, this.downsampleSize, 'r32float', this._engine);
        this.depthTextureArray.build();
        
        this.aoTextureArray =  new StorageTextureArray(`${this.name}_ao_tex`, this.downsampleSize, 'r32float', this._engine);
        this.aoTextureArray.build();
        
        this.interleavedAOTexture = new RenderTexture(`${this.name}_inter`,{width: depthTexture.width, height: depthTexture.height}, 'r16float', this._engine);
        this.interleavedAOTexture.build();

        let blurSize;
        if(this.halfResBlur){
            blurSize = {width: Math.ceil(this.depthTexture.width*0.5), height: Math.ceil(this.depthTexture.height*0.5)};
            this.blurCount = 3;
        }else{
            blurSize = {width: this.depthTexture.width, height:this.depthTexture.height};
            this.blurCount = 4;
        }
        this.blurredTexturePing = new RenderTexture(`${this.name}_blur_ping`,blurSize, 'r16float', this._engine);
        this.blurredTexturePing.build();
        this.blurredTexturePong = new RenderTexture(`${this.name}_blur_pong`,blurSize, 'r16float', this._engine);
        this.blurredTexturePong.build();

        // this._engine.device.pushErrorScope('validation');
        this.depthEffect.setup(depthTexture, this.linearDepthTexture);
        this.deinterleaveEffect.setup(this.linearDepthTexture, this.depthTextureArray);
        this.AOEffect.setup(this.depthTextureArray, deferredNormal, this.aoTextureArray);

        this.interleaveEffect.setup(this.aoTextureArray, this.interleavedAOTexture);

        if(this.blurCount > 0){ // Do Blur
            this.blurEffect.setup(this.interleavedAOTexture, this.linearDepthTexture, this.blurredTexturePing, this.blurredTexturePong);
            this.blurEffect.blurCount = this.blurCount;
            // this.blurEffect.setup(this.interleavedTexture, this.depthTexture, this.blurredTexturePing, this.blurredTexturePong);
            this.blendEffect.setup(inputColorTexture, this.blurredTexturePong, destinationTexture);
        }else{
            this.blendEffect.setup(inputColorTexture, this.interleavedAOTexture, destinationTexture);
        }

        // this._engine.device.popErrorScope().then((err) => err && console.error(err.message));

    }

    render(commandEncoder, engine){
        // this._engine.device.pushErrorScope('validation');
        this.depthEffect.render(commandEncoder, engine);
        this.deinterleaveEffect.compute(commandEncoder, engine);
        this.AOEffect.compute(commandEncoder, engine);
        this.interleaveEffect.render(commandEncoder, engine);
        if(this.blurCount > 0){
            this.blurEffect.render(commandEncoder, engine);
        }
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
        const newSize = {width: this.depthTexture.width, height: this.depthTexture.height};
        this.linearDepthTexture.resize(newSize)
        this.interleavedAOTexture.resize(newSize);

        let blurSize;
        if(this.halfResBlur){
            blurSize = {width: Math.ceil(this.depthTexture.width*0.5), height: Math.ceil(this.depthTexture.height*0.5)};
        }else{
            blurSize = {width: this.depthTexture.width, height:this.depthTexture.height};
        }
        this.blurredTexturePing.resize(blurSize);
        this.blurredTexturePong.resize(blurSize);


        this.depthEffect.onResize(engine);
        this.deinterleaveEffect.onResize(engine);
        this.AOEffect.onResize(engine);
        this.interleaveEffect.onResize(engine);
        this.blurEffect.onResize(engine);
        this.blendEffect.onResize(engine);
    }

}