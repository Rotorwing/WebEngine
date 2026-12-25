class SMAABlendingEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultSMAABlendingEffectShader']);

        this.renderDescriptor = {
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 0.0],
                loadOp: 'clear',
                storeOp: 'store',
                depthReadOnly: true,
            }
            ],
        };

        this.sourceTexture;
        this.blendTexture;
        this.outputTexture;
        this.sharedUniforms;
        this.colorSampler;
    }

    setup(blendTexture, sourceTexture, destinationTexture, sharedUniforms){
        this.sourceTexture = sourceTexture;
        this.blendTexture = blendTexture;
        this.outputTexture = destinationTexture;
        this.sharedUniforms = sharedUniforms;

        this.colorSampler = this._engine.device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            addressModeU: 'clamp-to-edge',
            addressModeV: 'clamp-to-edge',
        });

        this.addUniformBinding(0, this.sharedUniforms.buffer);
        this.addTextureViewBinding(1);
        this.addTextureSamplerBinding(2, this.colorSampler);
        this.addTextureViewBinding(3);
        this.addTextureSamplerBinding(4, this.blendTexture.sampler);

        this._build();
    }

    _build(){
        this.setTextureView(1, this.sourceTexture.view);
        this.setTextureView(3, this.blendTexture.view);
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._buildBindGroup();
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._build();
    }
}