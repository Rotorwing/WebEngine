class StandardDeferredMaterial extends Material {
    static UnifiedBindGroup = undefined;
    constructor(name, engine) {
        super(name, engine, ShaderStore.getShader('defaultDeferredShader'));

        this._diffuseColor = [1.0, 1.0, 1.0];
        this._roughnessFactor = 1.0;
        this._metalnessFactor = 1.0;
        this._emissiveColor = [0.0, 0.0, 0.0];
        this._ambientOcclusionFactor = 1.0;

        this.linearSampler = engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });

        this._diffuseTextureTransform = {offset:[0,0], scale:[1,1]};
        this._roughnessTextureTransform = {offset:[0,0], scale:[1,1]};
        this._normalTextureTransform = {offset:[0,0], scale:[1,1]};
        // this._ambientOcclusionTextureTransform = {offset:[0,0], scale:[1,1]};
        // this._emissiveTextureTransform = {offset:[0,0], scale:[1,1]};

        // this.setDiffuseTexture(PlaceholderTextures.whiteTexture);
        // this.setRoughnessTexture(PlaceholderTextures.grayTexture);
        // this.setNormalTexture(PlaceholderTextures.normalTexture);

    //     this.setAmbientOcclusionTexture(PlaceholderTextures.whiteTexture);
    //     this.setEmissiveTexture(PlaceholderTextures.blackTexture);

        this.useUnifiedBindGroup = false;

        this.setup(); // Setup doesn't need any args, so it can be called right away
    }

    _buildBindGroup(){
        if(this.useUnifiedBindGroup){
            if(!this.constructor.UnifiedBindGroup){
                super._buildBindGroup();
                this.constructor.UnifiedBindGroup = this._bindGroup;
            }else{
                this._bindGroup = this.constructor.UnifiedBindGroup;
            }
        }else{
            super._buildBindGroup();
        }
    }

    setup() {
        // this.addUniform('fragmentUniforms', 0, 5, new Float32Array(5));
        this.addTexture('diffuseTexture', 0, PlaceholderTextures.whiteTexture);//, this.linearSampler);
        this.addTexture('normalTexture', 2, PlaceholderTextures.normalTexture);//, this.linearSampler);
        this.addTexture('roughnessTexture', 4, PlaceholderTextures.grayTexture);//, this.linearSampler);
        
        this._build();
    }

    setDiffuseColorFactor(color) {
        this._diffuseColor = color;
        this.dirtyUniforms();
    }
    setRoughnessFactor(value) {
        this._roughnessFactor = value;
        this.dirtyUniforms();
    }
    setMetalnessFactor(value) {
        this._metalnessFactor = value;
        this.dirtyUniforms();
    }
    setEmissiveColor(color) {
        this._emissiveColor = color;
        this.dirtyUniforms();
    }
    setAmbientOcclusionFactor(value) {
        this._ambientOcclusionFactor = value;
        this.dirtyUniforms();
    }

    // setNormalScale(value) {
    //     this._uniforms['fragmentUniforms'].data.normalScale = value;
    // }

    setDiffuseTexture(texture) {
        this.setTexture('diffuseTexture', texture);
        // this.dirtyUniforms();
    }
    setRoughnessTexture(texture) {
        this.setTexture('roughnessTexture', texture);
        // this.dirtyUniforms();
    }
    setNormalTexture(texture) {
        this.setTexture('normalTexture', texture);
        // this.dirtyUniforms();
    }
    setAmbientOcclusionTexture(texture) {
        this.setTexture('ambientOcclusionTexture', texture);
        // this.dirtyUniforms();
    }
    setEmissiveTexture(texture) {
        this.setTexture('emissiveTexture', texture);
        // this.dirtyUniforms();
    }

    setDiffuseTextureTransform(offset, scale){
        this._diffuseTextureTransform.offset = offset;
        this._diffuseTextureTransform.scale = scale;
        this.dirtyUniforms();
    }
    setRoughnessTextureTransform(offset, scale){
        this._roughnessTextureTransform.offset = offset;
        this._roughnessTextureTransform.scale = scale;
        this.dirtyUniforms();
    }
    setNormalTextureTransform(offset, scale){
        this._normalTextureTransform.offset = offset;
        this._normalTextureTransform.scale = scale;
        this.dirtyUniforms();
    }
    setAmbientOcclusionTextureTransform(offset, scale){
        this._ambientOcclusionTextureTransform.offset = offset;
        this._ambientOcclusionTextureTransform.scale = scale;
        this.dirtyUniforms();
    }
    setEmissiveTextureTransform(offset, scale){
        this._emissiveTextureTransform.offset = offset;
        this._emissiveTextureTransform.scale = scale;
        this.dirtyUniforms();
    }

    updateUniforms() {
        // this._uniforms['fragmentUniforms'].data.set(this._diffuseColor, 0);
        // this._uniforms['fragmentUniforms'].data[3] = this._roughnessFactor;
        // this._uniforms['fragmentUniforms'].data[4] = this._metalnessFactor;
        // this._uniforms['fragmentUniforms'].data.set(this._emissiveColor, 5);
        // this._uniforms['fragmentUniforms'].data[8] = this._ambientOcclusionFactor;

        super.updateUniforms();
    }

    _flattenTransform(transform){
        return [...transform.offset, ...transform.scale];
    }

    getUniformBuffer(){
        return [...this._diffuseColor, this._roughnessFactor,
                ...this._emissiveColor, this._metalnessFactor,
                //  this._ambientOcclusionFactor, 0,0,0,
                ...this._flattenTransform(this._diffuseTextureTransform),
                ...this._flattenTransform(this._roughnessTextureTransform),
                ...this._flattenTransform(this._normalTextureTransform),
                //  ...this._flattenTransform(_ambientOcclusionTextureTransform),
                //  ...this._flattenTransform(_emissiveTextureTransform),
                ]
    }
}