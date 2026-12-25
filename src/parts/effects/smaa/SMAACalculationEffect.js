class SMAACalculationEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultSMAACalculationEffectShader']);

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

        this.edgeTexture;
        this.areaTexture;
        this.searchTexture;
        this.outputTexture;
        this.sharedUniforms;
    }

    setup(edgeTexture, destinationTexture, areaTexture, searchTexture, sharedUniforms){
        this.edgeTexture = edgeTexture;
        this.areaTexture = areaTexture;
        this.searchTexture = searchTexture;
        this.outputTexture = destinationTexture;
        this.sharedUniforms = sharedUniforms;

        this.addUniformBinding(0, this.sharedUniforms.buffer);
        this.addTextureViewBinding(1);
        this.addTextureSamplerBinding(2, this.edgeTexture.sampler);
        this.addTextureViewBinding(3);
        this.addTextureSamplerBinding(4, this.areaTexture.sampler);
        this.addTextureViewBinding(5);
        this.addTextureSamplerBinding(6, this.searchTexture.sampler);

        this._build();
    }

    _build(){
        this.setTextureView(1, this.edgeTexture.view);
        this.setTextureView(3, this.areaTexture.view);
        this.setTextureView(5, this.searchTexture.view);
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._buildBindGroup();
    }

    onResize(engine){
        this.renderDescriptor.colorAttachments[0].view = this.outputTexture.view;
        this._build();
    }
}