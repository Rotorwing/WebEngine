class SMAAEffect {
    static areaTexture = null;
    static searchTexture = null;
    static texturesLoaded = false;

    static createTextures(engine){
        if(SMAAEffect.areaTexture && SMAAEffect.searchTexture){
            console.log("SMAAEffect.createTextures: already created");
            return;
        }

        const areaTexture = new Texture(`SMAA_area`, {width: 160, height: 560}, 'rgba8unorm', engine, "linear", "clamp-to-edge");
        const searchTexture = new Texture(`SMAA_search`, {width: 64, height: 16}, 'r8unorm', engine, "nearest", "clamp-to-edge");

        SMAAEffect.areaTexture = areaTexture;
        SMAAEffect.searchTexture = searchTexture;
    }

    static async loadTextures(engine){
        if(SMAAEffect.texturesLoaded){
            console.log("SMAAEffect.loadTextures: already loaded");
            return;
        }

        SMAAEffect.createTextures(engine);

        const areaTextureData = await FileTools.bitmapFromBase64Async(smaaTextures.area);
        const searchTextureData = await FileTools.bitmapFromBase64Async(smaaTextures.search);

        SMAAEffect.areaTexture.setFromBitmap(areaTextureData);
        SMAAEffect.searchTexture.setFromBitmap(searchTextureData);

        console.log("SMAAEffect.loadTextures: areaTexture", SMAAEffect.areaTexture, "searchTexture", SMAAEffect.searchTexture);

        SMAAEffect.texturesLoaded = true;
    }
    constructor(name, engine) {
        this.name = name;
        this._engine = engine;

        SMAAEffect.createTextures(engine);
        
        this.edgeDetectionEffect = new SMAAEdgeEffect(`${name}_edge`, engine);
        this.calculationEffect = new SMAACalculationEffect(`${name}_process`, engine);
        this.blendEffect = new SMAABlendingEffect(`${name}_blend`, engine);

        this.edgeDetectionRenderTexture = null;
        this.edgeDetectionRenderTextureSampler = null;

        this.blendRenderTexture = null;
        this.blendRenderTextureSampler = null;

        this.sourceTexture = null;
        this.destinationTexture = null;

        this.sharedData = new Float32Array(4);
        this.sharedDataUniform = null;
    }

    setup(sourceTexture, destinationTexture){
        this.sourceTexture = sourceTexture;
        this.destinationTexture = destinationTexture;

        this.edgeDetectionRenderTexture = new RenderTexture(`${this.name}_edge`,{width: sourceTexture.width, height: sourceTexture.height}, sourceTexture.config.format, this._engine);
        this.edgeDetectionRenderTexture.build();

        this.blendRenderTexture = new RenderTexture(`${this.name}_blend`,{width: sourceTexture.width, height: sourceTexture.height}, sourceTexture.config.format, this._engine);
        this.blendRenderTexture.build();

        this.sharedDataUniform = new Uniform(`${this.name}_sharedUniform`, this._engine.device, this.sharedData);

        this.edgeDetectionRenderTextureSampler = this._engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            addressModeU: 'clamp-to-edge',
            addressModeV: 'clamp-to-edge',
        });
        this.blendRenderTextureSampler = this._engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            addressModeU: 'clamp-to-edge',
            addressModeV: 'clamp-to-edge',
        });

        this.edgeDetectionRenderTexture.sampler = this.edgeDetectionRenderTextureSampler;
        this.blendRenderTexture.sampler = this.blendRenderTextureSampler;

        this.edgeDetectionEffect.setup(sourceTexture, this.edgeDetectionRenderTexture);
        // this.edgeDetectionEffect.setup(sourceTexture, destinationTexture);

        this.calculationEffect.setup(this.edgeDetectionRenderTexture, this.blendRenderTexture, SMAAEffect.areaTexture, SMAAEffect.searchTexture, this.sharedDataUniform);
        // this.calculationEffect.setup(this.edgeDetectionRenderTexture, destinationTexture, SMAAEffect.areaTexture, SMAAEffect.searchTexture, this.sharedDataUniform);
        this.blendEffect.setup(this.blendRenderTexture, sourceTexture, destinationTexture, this.sharedDataUniform);

        this.updateUniforms();
    }

    render(commandEncoder, engine){
        this.edgeDetectionEffect.render(commandEncoder, engine);
        this.calculationEffect.render(commandEncoder, engine);
        this.blendEffect.render(commandEncoder, engine);
    }

    onResize(engine){
        // Resize render targets
        const newSize = [this.sourceTexture.width, this.sourceTexture.height]
        this.edgeDetectionRenderTexture.resize(...newSize);
        this.blendRenderTexture.resize(...newSize);

        // update shared uniforms
        this.sharedDataUniform.data = this._getUniformData();
        this.sharedDataUniform.writeBuffer(this._engine.device);

        // call onResize for each effect
        this.edgeDetectionEffect.onResize(engine);
        this.calculationEffect.onResize(engine);
        this.blendEffect.onResize(engine);

        this.updateUniforms();
    }

    updateUniforms(){
        this.sharedData[0] = 1.0/this.sourceTexture.width;
        this.sharedData[1] = 1.0/this.sourceTexture.height;
        this.sharedData[2] = this.sourceTexture.width;
        this.sharedData[3] = this.sourceTexture.height;
        this.sharedDataUniform.writeBuffer(this._engine.device);
    }
}