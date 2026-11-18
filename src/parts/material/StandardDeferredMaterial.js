class StandardDeferredMaterial extends Material {
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader('deferredShader'));

        this._diffuseColor = [1.0, 1.0, 1.0];
        this._roughnessFactor = 1.0;
        this._metalnessFactor = 0.0;
        this._emissiveColor = [0.0, 0.0, 0.0];
        this._ambientOcclusionFactor = 1.0;

        this.linearSampler = engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });

        // this.setDiffuseTexture(PlaceholderTextures.whiteTexture);
        // this.setRoughnessTexture(PlaceholderTextures.grayTexture);
        // this.setNormalTexture(PlaceholderTextures.normalTexture);

    //     this.setAmbientOcclusionTexture(PlaceholderTextures.whiteTexture);
    //     this.setEmissiveTexture(PlaceholderTextures.blackTexture);

        this.setup(); // Setup doesn't need any args, so it can be called right away
    }

    setup() {
        // this.addUniform('fragmentUniforms', 0, 5, new Float32Array(5));
        this.addTexture('diffuseTexture', 0, PlaceholderTextures.whiteTexture);//, this.linearSampler);
        this.addTexture('normalTexture', 2, PlaceholderTextures.normalTexture);//, this.linearSampler);
        this.addTexture('roughnessTexture', 4, PlaceholderTextures.grayTexture);//, this.linearSampler);
        
        this._build();
    }

    setDiffuseColor(color) {
        this._diffuseColor = color;
    }

    setRoughnessFactor(value) {
        this._roughnessFactor = value;
    }

    setMetalnessFactor(value) {
        this._metalnessFactor = value;
    }

    setEmissiveColor(color) {
        this._emissiveColor = color;
    }

    setAmbientOcclusionFactor(value) {
        this._ambientOcclusionFactor = value;
    }

    // setNormalScale(value) {
    //     this._uniforms['fragmentUniforms'].data.normalScale = value;
    // }

    setDiffuseTexture(texture) {
        this.setTexture('diffuseTexture', texture);
    }

    setRoughnessTexture(texture) {
        this.setTexture('roughnessTexture', texture);
    }

    // setMetalnessTexture(texture) {
    //     this._textures['metalnessTexture'].texture = texture;
    // }

    setNormalTexture(texture) {
        this.setTexture('normalTexture', texture);
    }

    setAmbientOcclusionTexture(texture) {
        this.setTexture('ambientOcclusionTexture', texture);
    }

    setEmissiveTexture(texture) {
        this.setTexture('emissiveTexture', texture);
    }

    updateUniforms() {
        // this._uniforms['fragmentUniforms'].data.set(this._diffuseColor, 0);
        // this._uniforms['fragmentUniforms'].data[3] = this._roughnessFactor;
        // this._uniforms['fragmentUniforms'].data[4] = this._metalnessFactor;
        // this._uniforms['fragmentUniforms'].data.set(this._emissiveColor, 5);
        // this._uniforms['fragmentUniforms'].data[8] = this._ambientOcclusionFactor;

        super.updateUniforms();
    }
}